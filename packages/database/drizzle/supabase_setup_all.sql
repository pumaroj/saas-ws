-- =============================================================================
-- nucleoflow — setup completo para Supabase (SQL Editor)
-- Ejecutar UNA vez, entero, en: Dashboard → SQL → New query → Run
-- Idempotente (IF NOT EXISTS / DROP POLICY IF EXISTS).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0) Extensiones / schema
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 1) Tablas foundation (0000)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "organizations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "slug" varchar(64) NOT NULL UNIQUE,
  "country_code" varchar(2),
  "timezone" varchar(64) DEFAULT 'UTC' NOT NULL,
  "locale" varchar(8) DEFAULT 'es' NOT NULL,
  "currency" varchar(3) DEFAULT 'EUR' NOT NULL,
  "status" varchar(32) DEFAULT 'active' NOT NULL,
  "onboarding_step" varchar(64),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "profiles" (
  "id" uuid PRIMARY KEY NOT NULL,
  "display_name" text,
  "locale" varchar(8) DEFAULT 'es' NOT NULL,
  "avatar_url" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

DO $$ BEGIN
  ALTER TABLE "profiles"
    ADD CONSTRAINT "profiles_id_auth_users_fk"
    FOREIGN KEY ("id") REFERENCES auth.users("id") ON DELETE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "organization_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "role" varchar(32) DEFAULT 'owner' NOT NULL,
  "status" varchar(32) DEFAULT 'active' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "organization_members_org_user_uid" UNIQUE ("organization_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "organization_members_user_id_idx"
  ON "organization_members" ("user_id");

CREATE INDEX IF NOT EXISTS "organization_members_organization_id_idx"
  ON "organization_members" ("organization_id");

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, locale)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'locale', 'es')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for users created before the trigger
INSERT INTO public.profiles (id, display_name, locale)
SELECT
  u.id,
  COALESCE(u.raw_user_meta_data->>'display_name', split_part(u.email, '@', 1)),
  COALESCE(u.raw_user_meta_data->>'locale', 'es')
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "members_select_same_org" ON organization_members;
DROP POLICY IF EXISTS "members_select_own_or_peers" ON organization_members;
DROP POLICY IF EXISTS "members_insert_self_owner_bootstrap" ON organization_members;

DROP POLICY IF EXISTS "orgs_select_member" ON organizations;
DROP POLICY IF EXISTS "orgs_insert_authenticated" ON organizations;
DROP POLICY IF EXISTS "orgs_update_admin" ON organizations;
DROP POLICY IF EXISTS "orgs_delete_owner" ON organizations;

-- -----------------------------------------------------------------------------
-- 2) Helpers RLS (0001) — evita recursión en memberships
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = auth.uid() AND status = 'active';
$$;

REVOKE ALL ON FUNCTION public.user_org_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_org_ids() TO authenticated, service_role;

CREATE POLICY "members_select_own_or_peers" ON organization_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR organization_id IN (SELECT public.user_org_ids())
  );

CREATE POLICY "members_insert_self_owner_bootstrap" ON organization_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "orgs_select_member" ON organizations
  FOR SELECT TO authenticated
  USING (id IN (SELECT public.user_org_ids()));

-- Bootstrap: any signed-in user may create their first org
CREATE POLICY "orgs_insert_authenticated" ON organizations
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "orgs_update_admin" ON organizations
  FOR UPDATE TO authenticated
  USING (
    id IN (
      SELECT om.organization_id
      FROM public.organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role IN ('owner', 'admin')
    )
  );

CREATE POLICY "orgs_delete_owner" ON organizations
  FOR DELETE TO authenticated
  USING (
    id IN (
      SELECT om.organization_id
      FROM public.organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role = 'owner'
    )
  );

-- -----------------------------------------------------------------------------
-- 3) Channels + webhooks (0002)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "channels" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "type" varchar(32) DEFAULT 'whatsapp_cloud' NOT NULL,
  "name" text NOT NULL,
  "status" varchar(32) DEFAULT 'draft' NOT NULL,
  "phone_e164" varchar(32),
  "phone_number_id" varchar(64),
  "waba_id" varchar(64),
  "meta_business_id" varchar(64),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "channels_org_phone_number_id_uid" UNIQUE ("organization_id", "phone_number_id")
);

CREATE INDEX IF NOT EXISTS "channels_organization_id_idx"
  ON "channels" ("organization_id");

CREATE TABLE IF NOT EXISTS "channel_credentials" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "channel_id" uuid NOT NULL UNIQUE REFERENCES "channels"("id") ON DELETE CASCADE,
  "access_token_ciphertext" text,
  "token_expires_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "webhook_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid REFERENCES "organizations"("id") ON DELETE SET NULL,
  "channel_id" uuid REFERENCES "channels"("id") ON DELETE SET NULL,
  "provider" varchar(32) DEFAULT 'meta_whatsapp' NOT NULL,
  "external_event_id" text,
  "payload" jsonb NOT NULL,
  "status" varchar(32) DEFAULT 'received' NOT NULL,
  "error_message" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "processed_at" timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_external_event_id_uid"
  ON "webhook_events" ("external_event_id")
  WHERE "external_event_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "webhook_events_created_at_idx"
  ON "webhook_events" ("created_at" DESC);

ALTER TABLE channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "channels_select_member" ON channels;
CREATE POLICY "channels_select_member" ON channels
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "channels_insert_admin" ON channels;
CREATE POLICY "channels_insert_admin" ON channels
  FOR INSERT TO authenticated
  WITH CHECK (
    organization_id IN (
      SELECT om.organization_id FROM public.organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS "channels_update_admin" ON channels;
CREATE POLICY "channels_update_admin" ON channels
  FOR UPDATE TO authenticated
  USING (
    organization_id IN (
      SELECT om.organization_id FROM public.organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role IN ('owner', 'admin')
    )
  );

DROP POLICY IF EXISTS "channels_delete_admin" ON channels;
CREATE POLICY "channels_delete_admin" ON channels
  FOR DELETE TO authenticated
  USING (
    organization_id IN (
      SELECT om.organization_id FROM public.organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role IN ('owner', 'admin')
    )
  );

-- channel_credentials + webhook_events: sin policies para authenticated
-- (solo service_role / backend)

-- -----------------------------------------------------------------------------
-- 4) Messaging (0003)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "contacts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "phone_e164" varchar(32) NOT NULL,
  "display_name" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "contacts_org_phone_uid" UNIQUE ("organization_id", "phone_e164")
);

CREATE INDEX IF NOT EXISTS "contacts_organization_id_idx" ON "contacts" ("organization_id");

CREATE TABLE IF NOT EXISTS "conversations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "channel_id" uuid REFERENCES "channels"("id") ON DELETE SET NULL,
  "contact_id" uuid NOT NULL REFERENCES "contacts"("id") ON DELETE CASCADE,
  "status" varchar(32) DEFAULT 'open' NOT NULL,
  "assignee_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "unread_count" integer DEFAULT 0 NOT NULL,
  "last_message_at" timestamptz,
  "last_message_preview" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "conversations_org_last_message_idx"
  ON "conversations" ("organization_id", "last_message_at" DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS "conversations_org_status_idx"
  ON "conversations" ("organization_id", "status");

CREATE TABLE IF NOT EXISTS "messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "direction" varchar(16) NOT NULL,
  "type" varchar(32) DEFAULT 'text' NOT NULL,
  "body" text,
  "wa_message_id" varchar(128),
  "status" varchar(32) DEFAULT 'sent' NOT NULL,
  "visibility" varchar(32) DEFAULT 'public' NOT NULL,
  "is_internal" boolean DEFAULT false NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "messages_wa_message_id_uid" UNIQUE ("wa_message_id")
);

CREATE INDEX IF NOT EXISTS "messages_conversation_created_idx"
  ON "messages" ("conversation_id", "created_at");

ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contacts_select_member" ON contacts;
CREATE POLICY "contacts_select_member" ON contacts
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "contacts_write_member" ON contacts;
DROP POLICY IF EXISTS "contacts_insert_member" ON contacts;
CREATE POLICY "contacts_insert_member" ON contacts
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "contacts_update_member" ON contacts;
CREATE POLICY "contacts_update_member" ON contacts
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "conversations_select_member" ON conversations;
CREATE POLICY "conversations_select_member" ON conversations
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "conversations_insert_member" ON conversations;
CREATE POLICY "conversations_insert_member" ON conversations
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "conversations_update_member" ON conversations;
CREATE POLICY "conversations_update_member" ON conversations
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "messages_select_member" ON messages;
CREATE POLICY "messages_select_member" ON messages
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "messages_insert_member" ON messages;
CREATE POLICY "messages_insert_member" ON messages
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

-- -----------------------------------------------------------------------------
-- 5) Evolution credentials (0004)
-- -----------------------------------------------------------------------------
ALTER TABLE "channel_credentials"
  ADD COLUMN IF NOT EXISTS "provider_base_url" text,
  ADD COLUMN IF NOT EXISTS "provider_instance" text,
  ADD COLUMN IF NOT EXISTS "webhook_secret" text;

COMMENT ON COLUMN "channel_credentials"."access_token_ciphertext" IS
  'Provider API key / access token (store encrypted when ENCRYPTION_KEY is set)';
COMMENT ON COLUMN "channel_credentials"."provider_base_url" IS
  'BYO Evolution (or bridge) base URL, e.g. https://evo.example.com';
COMMENT ON COLUMN "channel_credentials"."provider_instance" IS
  'Evolution instance name';

-- -----------------------------------------------------------------------------
-- 6) GRANTS — sin esto aparece: permission denied for table …
-- -----------------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public
  TO authenticated, service_role;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
  TO authenticated, service_role;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public
  TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 7) Tags (etiquetas Chatwoot-like)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" varchar(64) NOT NULL,
  "color" varchar(16) DEFAULT '#25d366' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "tags_org_name_uid" UNIQUE ("organization_id", "name")
);

CREATE INDEX IF NOT EXISTS "tags_organization_id_idx" ON "tags" ("organization_id");

CREATE TABLE IF NOT EXISTS "conversation_tags" (
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "tag_id" uuid NOT NULL REFERENCES "tags"("id") ON DELETE CASCADE,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("conversation_id", "tag_id")
);

CREATE INDEX IF NOT EXISTS "conversation_tags_tag_id_idx" ON "conversation_tags" ("tag_id");

ALTER TABLE tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tags_select_member" ON tags;
CREATE POLICY "tags_select_member" ON tags
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "tags_insert_member" ON tags;
CREATE POLICY "tags_insert_member" ON tags
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "tags_update_member" ON tags;
CREATE POLICY "tags_update_member" ON tags
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "tags_delete_member" ON tags;
CREATE POLICY "tags_delete_member" ON tags
  FOR DELETE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "conversation_tags_select_member" ON conversation_tags;
CREATE POLICY "conversation_tags_select_member" ON conversation_tags
  FOR SELECT TO authenticated
  USING (
    conversation_id IN (
      SELECT c.id FROM conversations c
      WHERE c.organization_id IN (SELECT public.user_org_ids())
    )
  );

DROP POLICY IF EXISTS "conversation_tags_insert_member" ON conversation_tags;
CREATE POLICY "conversation_tags_insert_member" ON conversation_tags
  FOR INSERT TO authenticated
  WITH CHECK (
    conversation_id IN (
      SELECT c.id FROM conversations c
      WHERE c.organization_id IN (SELECT public.user_org_ids())
    )
  );

DROP POLICY IF EXISTS "conversation_tags_delete_member" ON conversation_tags;
CREATE POLICY "conversation_tags_delete_member" ON conversation_tags
  FOR DELETE TO authenticated
  USING (
    conversation_id IN (
      SELECT c.id FROM conversations c
      WHERE c.organization_id IN (SELECT public.user_org_ids())
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON tags TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON conversation_tags TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 8) Respuestas rápidas (canned)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "canned_responses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "short_code" varchar(64) NOT NULL,
  "content" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "canned_responses_org_short_code_uid" UNIQUE ("organization_id", "short_code")
);

CREATE INDEX IF NOT EXISTS "canned_responses_organization_id_idx"
  ON "canned_responses" ("organization_id");

ALTER TABLE canned_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "canned_select_member" ON canned_responses;
CREATE POLICY "canned_select_member" ON canned_responses
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "canned_insert_member" ON canned_responses;
CREATE POLICY "canned_insert_member" ON canned_responses
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "canned_update_member" ON canned_responses;
CREATE POLICY "canned_update_member" ON canned_responses
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "canned_delete_member" ON canned_responses;
CREATE POLICY "canned_delete_member" ON canned_responses
  FOR DELETE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON canned_responses TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 9) Members manage policies (owner/admin)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.user_is_org_admin(target_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND om.role IN ('owner', 'admin')
  );
$$;

REVOKE ALL ON FUNCTION public.user_is_org_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_is_org_admin(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "members_insert_admin" ON organization_members;
CREATE POLICY "members_insert_admin" ON organization_members
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "members_update_admin" ON organization_members;
CREATE POLICY "members_update_admin" ON organization_members
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "members_delete_admin" ON organization_members;
CREATE POLICY "members_delete_admin" ON organization_members
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

-- -----------------------------------------------------------------------------
-- 10) Message attachments + Storage bucket
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "message_attachments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "message_id" uuid NOT NULL REFERENCES "messages"("id") ON DELETE CASCADE,
  "storage_path" text NOT NULL,
  "file_name" text NOT NULL,
  "mime_type" varchar(128) NOT NULL,
  "size_bytes" integer,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "message_attachments_message_id_idx"
  ON "message_attachments" ("message_id");

ALTER TABLE message_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachments_select_member" ON message_attachments;
CREATE POLICY "attachments_select_member" ON message_attachments
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "attachments_insert_member" ON message_attachments;
CREATE POLICY "attachments_insert_member" ON message_attachments
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON message_attachments TO authenticated, service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'message-media',
  'message-media',
  false,
  10485760,
  ARRAY['image/jpeg','image/png','image/webp','image/gif','application/pdf','audio/mpeg','audio/ogg','video/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 11) Automations
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "automations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "event" varchar(64) NOT NULL,
  "conditions" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "actions" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "enabled" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "automations_org_event_idx"
  ON "automations" ("organization_id", "event")
  WHERE "enabled" = true;

ALTER TABLE automations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automations_select_member" ON automations;
CREATE POLICY "automations_select_member" ON automations
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "automations_insert_admin" ON automations;
CREATE POLICY "automations_insert_admin" ON automations
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "automations_update_admin" ON automations;
CREATE POLICY "automations_update_admin" ON automations
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "automations_delete_admin" ON automations;
CREATE POLICY "automations_delete_admin" ON automations
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON automations TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 12) Assistants + knowledge: ejecutar también
--     packages/database/drizzle/0010_assistants_knowledge.sql
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- 13) Message templates (WhatsApp / ventana 24h)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "message_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" varchar(128) NOT NULL,
  "language" varchar(16) NOT NULL DEFAULT 'es',
  "category" varchar(32) NOT NULL DEFAULT 'UTILITY',
  "status" varchar(32) NOT NULL DEFAULT 'draft',
  "body" text NOT NULL,
  "meta_template_id" varchar(128),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "message_templates_org_name_lang_uid" UNIQUE ("organization_id", "name", "language")
);

CREATE INDEX IF NOT EXISTS "message_templates_organization_id_idx"
  ON "message_templates" ("organization_id");

ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "templates_select_member" ON message_templates;
CREATE POLICY "templates_select_member" ON message_templates
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "templates_insert_member" ON message_templates;
CREATE POLICY "templates_insert_member" ON message_templates
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "templates_update_member" ON message_templates;
CREATE POLICY "templates_update_member" ON message_templates
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "templates_delete_member" ON message_templates;
CREATE POLICY "templates_delete_member" ON message_templates
  FOR DELETE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON message_templates TO authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 14) Reliability: webhook attempts + message_outbox
--     (también: packages/database/drizzle/0012_reliability.sql)
-- -----------------------------------------------------------------------------
ALTER TABLE webhook_events
  ADD COLUMN IF NOT EXISTS "attempts" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "next_attempt_at" timestamptz;

DROP INDEX IF EXISTS "webhook_events_external_event_id_uid";
CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_provider_external_uid"
  ON "webhook_events" ("provider", "external_event_id")
  WHERE "external_event_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "webhook_events_status_next_idx"
  ON "webhook_events" ("status", "next_attempt_at")
  WHERE "status" IN ('received', 'failed');

CREATE TABLE IF NOT EXISTS "message_outbox" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "channel_id" uuid REFERENCES "channels"("id") ON DELETE SET NULL,
  "conversation_id" uuid REFERENCES "conversations"("id") ON DELETE SET NULL,
  "message_id" uuid REFERENCES "messages"("id") ON DELETE SET NULL,
  "idempotency_key" varchar(128) NOT NULL,
  "provider" varchar(32) NOT NULL DEFAULT 'evolution',
  "kind" varchar(32) NOT NULL DEFAULT 'text',
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "status" varchar(32) NOT NULL DEFAULT 'pending',
  "attempts" integer NOT NULL DEFAULT 0,
  "max_attempts" integer NOT NULL DEFAULT 5,
  "next_attempt_at" timestamptz DEFAULT now() NOT NULL,
  "error_message" text,
  "provider_message_id" varchar(128),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "sent_at" timestamptz,
  CONSTRAINT "message_outbox_idempotency_uid" UNIQUE ("idempotency_key")
);

CREATE INDEX IF NOT EXISTS "message_outbox_pending_idx"
  ON "message_outbox" ("status", "next_attempt_at")
  WHERE "status" IN ('pending', 'failed');

CREATE INDEX IF NOT EXISTS "message_outbox_org_created_idx"
  ON "message_outbox" ("organization_id", "created_at" DESC);

ALTER TABLE message_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "outbox_select_member" ON message_outbox;
CREATE POLICY "outbox_select_member" ON message_outbox
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "outbox_insert_member" ON message_outbox;
CREATE POLICY "outbox_insert_member" ON message_outbox
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "outbox_update_member" ON message_outbox;
CREATE POLICY "outbox_update_member" ON message_outbox
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE ON message_outbox TO authenticated, service_role;

-- 15) CSAT ligero
--     (también: packages/database/drizzle/0013_csat.sql)

ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS "csat_pending" boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "conversations_csat_pending_idx"
  ON "conversations" ("organization_id", "contact_id")
  WHERE "csat_pending" = true;

CREATE TABLE IF NOT EXISTS "csat_settings" (
  "organization_id" uuid PRIMARY KEY REFERENCES "organizations"("id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "message_template" text NOT NULL DEFAULT '¿Cómo calificarías la atención? Responde con un número del 1 (malo) al 5 (excelente).',
  "thank_you_message" text NOT NULL DEFAULT '¡Gracias por tu valoración!',
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "csat_responses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
  "assignee_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "rating" smallint NOT NULL,
  "feedback" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "csat_responses_rating_chk" CHECK ("rating" >= 1 AND "rating" <= 5)
);

CREATE INDEX IF NOT EXISTS "csat_responses_org_created_idx"
  ON "csat_responses" ("organization_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "csat_responses_conversation_idx"
  ON "csat_responses" ("conversation_id", "created_at" DESC);

ALTER TABLE csat_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE csat_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "csat_settings_select_member" ON csat_settings;
CREATE POLICY "csat_settings_select_member" ON csat_settings
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "csat_settings_write_admin" ON csat_settings;
CREATE POLICY "csat_settings_write_admin" ON csat_settings
  FOR ALL TO authenticated
  USING (public.user_is_org_admin(organization_id))
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "csat_responses_select_member" ON csat_responses;
CREATE POLICY "csat_responses_select_member" ON csat_responses
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "csat_responses_insert_member" ON csat_responses;
CREATE POLICY "csat_responses_insert_member" ON csat_responses
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON csat_settings TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON csat_responses TO authenticated, service_role;

-- 16) Campañas plantilla
--     (también: packages/database/drizzle/0014_campaigns.sql)

CREATE TABLE IF NOT EXISTS "campaigns" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "channel_id" uuid REFERENCES "channels"("id") ON DELETE SET NULL,
  "template_id" uuid REFERENCES "message_templates"("id") ON DELETE SET NULL,
  "name" text NOT NULL,
  "status" varchar(32) NOT NULL DEFAULT 'draft',
  "body_params" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "audience" varchar(32) NOT NULL DEFAULT 'selected',
  "total_count" integer NOT NULL DEFAULT 0,
  "sent_count" integer NOT NULL DEFAULT 0,
  "failed_count" integer NOT NULL DEFAULT 0,
  "skipped_count" integer NOT NULL DEFAULT 0,
  "created_by" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "started_at" timestamptz,
  "completed_at" timestamptz,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "campaigns_org_created_idx"
  ON "campaigns" ("organization_id", "created_at" DESC);

CREATE TABLE IF NOT EXISTS "campaign_recipients" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "campaign_id" uuid NOT NULL REFERENCES "campaigns"("id") ON DELETE CASCADE,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "contact_id" uuid NOT NULL REFERENCES "contacts"("id") ON DELETE CASCADE,
  "conversation_id" uuid REFERENCES "conversations"("id") ON DELETE SET NULL,
  "message_id" uuid REFERENCES "messages"("id") ON DELETE SET NULL,
  "status" varchar(32) NOT NULL DEFAULT 'pending',
  "error_message" text,
  "sent_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "campaign_recipients_campaign_contact_uid" UNIQUE ("campaign_id", "contact_id")
);

CREATE INDEX IF NOT EXISTS "campaign_recipients_campaign_status_idx"
  ON "campaign_recipients" ("campaign_id", "status");

ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "campaigns_select_member" ON campaigns;
CREATE POLICY "campaigns_select_member" ON campaigns
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "campaigns_insert_member" ON campaigns;
CREATE POLICY "campaigns_insert_member" ON campaigns
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "campaigns_update_member" ON campaigns;
CREATE POLICY "campaigns_update_member" ON campaigns
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "campaign_recipients_select_member" ON campaign_recipients;
CREATE POLICY "campaign_recipients_select_member" ON campaign_recipients
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "campaign_recipients_insert_member" ON campaign_recipients;
CREATE POLICY "campaign_recipients_insert_member" ON campaign_recipients
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "campaign_recipients_update_member" ON campaign_recipients;
CREATE POLICY "campaign_recipients_update_member" ON campaign_recipients
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE ON campaigns TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON campaign_recipients TO authenticated, service_role;

-- 17) Asignación round-robin
--     (también: packages/database/drizzle/0015_assignment.sql)

CREATE TABLE IF NOT EXISTS "assignment_settings" (
  "organization_id" uuid PRIMARY KEY REFERENCES "organizations"("id") ON DELETE CASCADE,
  "mode" varchar(32) NOT NULL DEFAULT 'manual',
  "last_assignee_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE assignment_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "assignment_settings_select_member" ON assignment_settings;
CREATE POLICY "assignment_settings_select_member" ON assignment_settings
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "assignment_settings_write_admin" ON assignment_settings;
CREATE POLICY "assignment_settings_write_admin" ON assignment_settings
  FOR ALL TO authenticated
  USING (public.user_is_org_admin(organization_id))
  WITH CHECK (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON assignment_settings TO authenticated, service_role;

-- 18) Webhooks salientes
--     (también: packages/database/drizzle/0016_webhooks_outbound.sql)

CREATE TABLE IF NOT EXISTS "org_webhooks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "url" text NOT NULL,
  "secret" varchar(128) NOT NULL,
  "events" jsonb NOT NULL DEFAULT '["message.inbound","conversation.created","conversation.status_changed"]'::jsonb,
  "enabled" boolean NOT NULL DEFAULT true,
  "last_status" integer,
  "last_error" text,
  "last_delivered_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "org_webhooks_org_enabled_idx"
  ON "org_webhooks" ("organization_id")
  WHERE "enabled" = true;

ALTER TABLE org_webhooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_webhooks_select_member" ON org_webhooks;
CREATE POLICY "org_webhooks_select_member" ON org_webhooks
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "org_webhooks_write_admin" ON org_webhooks;
CREATE POLICY "org_webhooks_insert_admin" ON org_webhooks
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_webhooks_update_admin" ON org_webhooks;
CREATE POLICY "org_webhooks_update_admin" ON org_webhooks
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_webhooks_delete_admin" ON org_webhooks;
CREATE POLICY "org_webhooks_delete_admin" ON org_webhooks
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON org_webhooks TO authenticated, service_role;

-- 19) API keys
--     (también: packages/database/drizzle/0017_api_keys.sql)

CREATE TABLE IF NOT EXISTS "org_api_keys" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "key_prefix" varchar(24) NOT NULL,
  "key_hash" varchar(64) NOT NULL,
  "scopes" jsonb NOT NULL DEFAULT '["read"]'::jsonb,
  "last_used_at" timestamptz,
  "revoked_at" timestamptz,
  "created_by" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "org_api_keys_key_hash_uid" UNIQUE ("key_hash")
);

CREATE INDEX IF NOT EXISTS "org_api_keys_org_idx"
  ON "org_api_keys" ("organization_id")
  WHERE "revoked_at" IS NULL;

CREATE INDEX IF NOT EXISTS "org_api_keys_prefix_idx"
  ON "org_api_keys" ("key_prefix")
  WHERE "revoked_at" IS NULL;

ALTER TABLE org_api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_api_keys_select_member" ON org_api_keys;
CREATE POLICY "org_api_keys_select_member" ON org_api_keys
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "org_api_keys_insert_admin" ON org_api_keys;
CREATE POLICY "org_api_keys_insert_admin" ON org_api_keys
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_api_keys_update_admin" ON org_api_keys;
CREATE POLICY "org_api_keys_update_admin" ON org_api_keys
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_api_keys_delete_admin" ON org_api_keys;
CREATE POLICY "org_api_keys_delete_admin" ON org_api_keys
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON org_api_keys TO authenticated, service_role;

-- 20) Teams
--     (también: packages/database/drizzle/0018_teams.sql)

CREATE TABLE IF NOT EXISTS "teams" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "description" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "teams_org_name_uid" UNIQUE ("organization_id", "name")
);

CREATE INDEX IF NOT EXISTS "teams_organization_id_idx"
  ON "teams" ("organization_id");

CREATE TABLE IF NOT EXISTS "team_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "team_id" uuid NOT NULL REFERENCES "teams"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "team_members_team_user_uid" UNIQUE ("team_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "team_members_user_id_idx"
  ON "team_members" ("user_id");

ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS "team_id" uuid REFERENCES "teams"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "conversations_team_id_idx"
  ON "conversations" ("team_id")
  WHERE "team_id" IS NOT NULL;

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teams_select_member" ON teams;
CREATE POLICY "teams_select_member" ON teams
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "teams_insert_admin" ON teams;
CREATE POLICY "teams_insert_admin" ON teams
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "teams_update_admin" ON teams;
CREATE POLICY "teams_update_admin" ON teams
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "teams_delete_admin" ON teams;
CREATE POLICY "teams_delete_admin" ON teams
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "team_members_select_member" ON team_members;
CREATE POLICY "team_members_select_member" ON team_members
  FOR SELECT TO authenticated
  USING (
    team_id IN (
      SELECT t.id FROM public.teams t
      WHERE t.organization_id IN (SELECT public.user_org_ids())
    )
  );

DROP POLICY IF EXISTS "team_members_write_admin" ON team_members;
CREATE POLICY "team_members_insert_admin" ON team_members
  FOR INSERT TO authenticated
  WITH CHECK (
    team_id IN (
      SELECT t.id FROM public.teams t
      WHERE public.user_is_org_admin(t.organization_id)
    )
  );

DROP POLICY IF EXISTS "team_members_delete_admin" ON team_members;
CREATE POLICY "team_members_delete_admin" ON team_members
  FOR DELETE TO authenticated
  USING (
    team_id IN (
      SELECT t.id FROM public.teams t
      WHERE public.user_is_org_admin(t.organization_id)
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON teams TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON team_members TO authenticated, service_role;

-- 21) SLA
--     (también: packages/database/drizzle/0019_sla.sql)

CREATE TABLE IF NOT EXISTS "sla_settings" (
  "organization_id" uuid PRIMARY KEY REFERENCES "organizations"("id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "first_response_minutes" integer NOT NULL DEFAULT 30,
  "resolution_minutes" integer NOT NULL DEFAULT 1440,
  "timezone" varchar(64) NOT NULL DEFAULT 'Europe/Madrid',
  "business_hours_only" boolean NOT NULL DEFAULT false,
  "hours_json" jsonb NOT NULL DEFAULT '{
    "1":[["09:00","18:00"]],
    "2":[["09:00","18:00"]],
    "3":[["09:00","18:00"]],
    "4":[["09:00","18:00"]],
    "5":[["09:00","18:00"]],
    "0":[],
    "6":[]
  }'::jsonb,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE sla_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sla_settings_select_member" ON sla_settings;
CREATE POLICY "sla_settings_select_member" ON sla_settings
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "sla_settings_write_admin" ON sla_settings;
CREATE POLICY "sla_settings_write_admin" ON sla_settings
  FOR ALL TO authenticated
  USING (public.user_is_org_admin(organization_id))
  WITH CHECK (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON sla_settings TO authenticated, service_role;

-- Fin. Luego: /onboarding → crear negocio.


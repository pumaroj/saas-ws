-- Messaging core (usable before Meta; seed demo locally)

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

-- Contacts
DROP POLICY IF EXISTS "contacts_select_member" ON contacts;
CREATE POLICY "contacts_select_member" ON contacts
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "contacts_write_member" ON contacts;
CREATE POLICY "contacts_insert_member" ON contacts
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "contacts_update_member" ON contacts;
CREATE POLICY "contacts_update_member" ON contacts
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

-- Conversations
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

-- Messages
DROP POLICY IF EXISTS "messages_select_member" ON messages;
CREATE POLICY "messages_select_member" ON messages
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "messages_insert_member" ON messages;
CREATE POLICY "messages_insert_member" ON messages
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

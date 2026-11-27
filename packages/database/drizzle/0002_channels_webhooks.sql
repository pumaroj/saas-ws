-- Phase 3 foundation: WhatsApp channels + webhook outbox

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

-- Channels: org members can read/write (admins manage)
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

-- Credentials: no policies for authenticated → only service_role
-- (intentional lock-down)

-- Webhook events: no client access

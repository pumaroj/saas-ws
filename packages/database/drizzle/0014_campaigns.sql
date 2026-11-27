-- Light template campaigns (one-off broadcast via approved templates)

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

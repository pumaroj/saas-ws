-- WhatsApp message templates (manual until Meta sync)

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

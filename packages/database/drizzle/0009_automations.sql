-- Lightweight automation rules (Chatwoot-like JSON, no canvas)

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

DROP POLICY IF EXISTS "automations_write_admin" ON automations;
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

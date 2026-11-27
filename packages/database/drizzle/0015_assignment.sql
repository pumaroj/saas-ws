-- Light assignment policy: manual | round_robin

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

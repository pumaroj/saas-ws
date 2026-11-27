-- Light teams: group agents + assign conversations to a team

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

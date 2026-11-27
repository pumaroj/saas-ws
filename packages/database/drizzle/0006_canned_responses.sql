-- Quick replies / canned responses (Chatwoot-like, clean-room)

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

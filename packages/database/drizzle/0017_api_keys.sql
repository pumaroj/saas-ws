-- Organization API keys (hashed; plaintext shown once)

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

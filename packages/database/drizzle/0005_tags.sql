-- Tags (Chatwoot-like labels, clean-room)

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

DROP POLICY IF EXISTS "conversation_tags_write_member" ON conversation_tags;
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

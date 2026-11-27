-- Assistants + light knowledge (Dify-inspired, clean-room, no embeddings yet)

CREATE TABLE IF NOT EXISTS "knowledge_bases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "knowledge_bases_organization_id_idx"
  ON "knowledge_bases" ("organization_id");

CREATE TABLE IF NOT EXISTS "knowledge_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "knowledge_base_id" uuid NOT NULL REFERENCES "knowledge_bases"("id") ON DELETE CASCADE,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "status" varchar(32) NOT NULL DEFAULT 'ready',
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "knowledge_documents_kb_id_idx"
  ON "knowledge_documents" ("knowledge_base_id");

CREATE TABLE IF NOT EXISTS "assistants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "system_prompt" text NOT NULL DEFAULT 'Eres un asistente de atención al cliente por WhatsApp. Responde breve y en el idioma del cliente.',
  "model" varchar(64) NOT NULL DEFAULT 'gpt-4o-mini',
  "knowledge_base_id" uuid REFERENCES "knowledge_bases"("id") ON DELETE SET NULL,
  "is_default" boolean NOT NULL DEFAULT false,
  "enabled" boolean NOT NULL DEFAULT true,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "assistants_organization_id_idx"
  ON "assistants" ("organization_id");

CREATE TABLE IF NOT EXISTS "ai_usage" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "assistant_id" uuid REFERENCES "assistants"("id") ON DELETE SET NULL,
  "conversation_id" uuid,
  "tokens_in" integer NOT NULL DEFAULT 0,
  "tokens_out" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "ai_usage_org_created_idx"
  ON "ai_usage" ("organization_id", "created_at" DESC);

ALTER TABLE knowledge_bases ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistants ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "kb_select" ON knowledge_bases;
CREATE POLICY "kb_select" ON knowledge_bases FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "kb_write" ON knowledge_bases;
CREATE POLICY "kb_insert" ON knowledge_bases FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "kb_update" ON knowledge_bases;
CREATE POLICY "kb_update" ON knowledge_bases FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "kb_delete" ON knowledge_bases;
CREATE POLICY "kb_delete" ON knowledge_bases FOR DELETE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "kd_select" ON knowledge_documents;
CREATE POLICY "kd_select" ON knowledge_documents FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "kd_insert" ON knowledge_documents;
CREATE POLICY "kd_insert" ON knowledge_documents FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "kd_update" ON knowledge_documents;
CREATE POLICY "kd_update" ON knowledge_documents FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "kd_delete" ON knowledge_documents;
CREATE POLICY "kd_delete" ON knowledge_documents FOR DELETE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "asst_select" ON assistants;
CREATE POLICY "asst_select" ON assistants FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "asst_insert" ON assistants;
CREATE POLICY "asst_insert" ON assistants FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "asst_update" ON assistants;
CREATE POLICY "asst_update" ON assistants FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "asst_delete" ON assistants;
CREATE POLICY "asst_delete" ON assistants FOR DELETE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "ai_usage_select" ON ai_usage;
CREATE POLICY "ai_usage_select" ON ai_usage FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));
DROP POLICY IF EXISTS "ai_usage_insert" ON ai_usage;
CREATE POLICY "ai_usage_insert" ON ai_usage FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON knowledge_bases TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON knowledge_documents TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON assistants TO authenticated, service_role;
GRANT SELECT, INSERT ON ai_usage TO authenticated, service_role;

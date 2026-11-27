-- Light CSAT: survey on resolve + 1–5 rating reply

ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS "csat_pending" boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "conversations_csat_pending_idx"
  ON "conversations" ("organization_id", "contact_id")
  WHERE "csat_pending" = true;

CREATE TABLE IF NOT EXISTS "csat_settings" (
  "organization_id" uuid PRIMARY KEY REFERENCES "organizations"("id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "message_template" text NOT NULL DEFAULT '¿Cómo calificarías la atención? Responde con un número del 1 (malo) al 5 (excelente).',
  "thank_you_message" text NOT NULL DEFAULT '¡Gracias por tu valoración!',
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "csat_responses" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
  "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
  "assignee_id" uuid REFERENCES "profiles"("id") ON DELETE SET NULL,
  "rating" smallint NOT NULL,
  "feedback" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "csat_responses_rating_chk" CHECK ("rating" >= 1 AND "rating" <= 5)
);

CREATE INDEX IF NOT EXISTS "csat_responses_org_created_idx"
  ON "csat_responses" ("organization_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "csat_responses_conversation_idx"
  ON "csat_responses" ("conversation_id", "created_at" DESC);

ALTER TABLE csat_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE csat_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "csat_settings_select_member" ON csat_settings;
CREATE POLICY "csat_settings_select_member" ON csat_settings
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "csat_settings_write_admin" ON csat_settings;
CREATE POLICY "csat_settings_write_admin" ON csat_settings
  FOR ALL TO authenticated
  USING (public.user_is_org_admin(organization_id))
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "csat_responses_select_member" ON csat_responses;
CREATE POLICY "csat_responses_select_member" ON csat_responses
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "csat_responses_insert_member" ON csat_responses;
CREATE POLICY "csat_responses_insert_member" ON csat_responses
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON csat_settings TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON csat_responses TO authenticated, service_role;

-- Reliability: webhook attempts + outbound message outbox (idempotency / redrive)

ALTER TABLE webhook_events
  ADD COLUMN IF NOT EXISTS "attempts" integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "next_attempt_at" timestamptz;

DROP INDEX IF EXISTS "webhook_events_external_event_id_uid";
CREATE UNIQUE INDEX IF NOT EXISTS "webhook_events_provider_external_uid"
  ON "webhook_events" ("provider", "external_event_id")
  WHERE "external_event_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "webhook_events_status_next_idx"
  ON "webhook_events" ("status", "next_attempt_at")
  WHERE "status" IN ('received', 'failed');

CREATE TABLE IF NOT EXISTS "message_outbox" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "channel_id" uuid REFERENCES "channels"("id") ON DELETE SET NULL,
  "conversation_id" uuid REFERENCES "conversations"("id") ON DELETE SET NULL,
  "message_id" uuid REFERENCES "messages"("id") ON DELETE SET NULL,
  "idempotency_key" varchar(128) NOT NULL,
  "provider" varchar(32) NOT NULL DEFAULT 'evolution',
  "kind" varchar(32) NOT NULL DEFAULT 'text',
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "status" varchar(32) NOT NULL DEFAULT 'pending',
  "attempts" integer NOT NULL DEFAULT 0,
  "max_attempts" integer NOT NULL DEFAULT 5,
  "next_attempt_at" timestamptz DEFAULT now() NOT NULL,
  "error_message" text,
  "provider_message_id" varchar(128),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  "sent_at" timestamptz,
  CONSTRAINT "message_outbox_idempotency_uid" UNIQUE ("idempotency_key")
);

CREATE INDEX IF NOT EXISTS "message_outbox_pending_idx"
  ON "message_outbox" ("status", "next_attempt_at")
  WHERE "status" IN ('pending', 'failed');

CREATE INDEX IF NOT EXISTS "message_outbox_org_created_idx"
  ON "message_outbox" ("organization_id", "created_at" DESC);

ALTER TABLE message_outbox ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "outbox_select_member" ON message_outbox;
CREATE POLICY "outbox_select_member" ON message_outbox
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "outbox_insert_member" ON message_outbox;
CREATE POLICY "outbox_insert_member" ON message_outbox
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "outbox_update_member" ON message_outbox;
CREATE POLICY "outbox_update_member" ON message_outbox
  FOR UPDATE TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE ON message_outbox TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON webhook_events TO service_role;

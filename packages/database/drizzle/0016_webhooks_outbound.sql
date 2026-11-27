-- Customer outbound webhooks (signed HTTP callbacks)

CREATE TABLE IF NOT EXISTS "org_webhooks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "url" text NOT NULL,
  "secret" varchar(128) NOT NULL,
  "events" jsonb NOT NULL DEFAULT '["message.inbound","conversation.created","conversation.status_changed"]'::jsonb,
  "enabled" boolean NOT NULL DEFAULT true,
  "last_status" integer,
  "last_error" text,
  "last_delivered_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "org_webhooks_org_enabled_idx"
  ON "org_webhooks" ("organization_id")
  WHERE "enabled" = true;

ALTER TABLE org_webhooks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "org_webhooks_select_member" ON org_webhooks;
CREATE POLICY "org_webhooks_select_member" ON org_webhooks
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "org_webhooks_write_admin" ON org_webhooks;
CREATE POLICY "org_webhooks_insert_admin" ON org_webhooks
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_webhooks_update_admin" ON org_webhooks;
CREATE POLICY "org_webhooks_update_admin" ON org_webhooks
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "org_webhooks_delete_admin" ON org_webhooks;
CREATE POLICY "org_webhooks_delete_admin" ON org_webhooks
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON org_webhooks TO authenticated, service_role;

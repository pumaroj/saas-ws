-- Light SLA: first-response / resolution targets + optional business hours

CREATE TABLE IF NOT EXISTS "sla_settings" (
  "organization_id" uuid PRIMARY KEY REFERENCES "organizations"("id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL DEFAULT false,
  "first_response_minutes" integer NOT NULL DEFAULT 30,
  "resolution_minutes" integer NOT NULL DEFAULT 1440,
  "timezone" varchar(64) NOT NULL DEFAULT 'Europe/Madrid',
  "business_hours_only" boolean NOT NULL DEFAULT false,
  -- day 0=Sun … 6=Sat → [["09:00","18:00"]] or [] if closed
  "hours_json" jsonb NOT NULL DEFAULT '{
    "1":[["09:00","18:00"]],
    "2":[["09:00","18:00"]],
    "3":[["09:00","18:00"]],
    "4":[["09:00","18:00"]],
    "5":[["09:00","18:00"]],
    "0":[],
    "6":[]
  }'::jsonb,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE sla_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sla_settings_select_member" ON sla_settings;
CREATE POLICY "sla_settings_select_member" ON sla_settings
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "sla_settings_write_admin" ON sla_settings;
CREATE POLICY "sla_settings_write_admin" ON sla_settings
  FOR ALL TO authenticated
  USING (public.user_is_org_admin(organization_id))
  WITH CHECK (public.user_is_org_admin(organization_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON sla_settings TO authenticated, service_role;

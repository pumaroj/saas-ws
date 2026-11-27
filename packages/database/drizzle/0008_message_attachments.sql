-- Message media attachments + Storage bucket

CREATE TABLE IF NOT EXISTS "message_attachments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "message_id" uuid NOT NULL REFERENCES "messages"("id") ON DELETE CASCADE,
  "storage_path" text NOT NULL,
  "file_name" text NOT NULL,
  "mime_type" varchar(128) NOT NULL,
  "size_bytes" integer,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "message_attachments_message_id_idx"
  ON "message_attachments" ("message_id");

CREATE INDEX IF NOT EXISTS "message_attachments_organization_id_idx"
  ON "message_attachments" ("organization_id");

ALTER TABLE message_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attachments_select_member" ON message_attachments;
CREATE POLICY "attachments_select_member" ON message_attachments
  FOR SELECT TO authenticated
  USING (organization_id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "attachments_insert_member" ON message_attachments;
CREATE POLICY "attachments_insert_member" ON message_attachments
  FOR INSERT TO authenticated
  WITH CHECK (organization_id IN (SELECT public.user_org_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON message_attachments TO authenticated, service_role;

-- Storage bucket (private). Run in Supabase SQL Editor.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'message-media',
  'message-media',
  false,
  10485760,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'application/pdf',
    'audio/mpeg',
    'audio/ogg',
    'video/mp4'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- Service role uploads; authenticated read via signed URLs from app.
-- Optional: allow org members to upload via RLS if using client upload later.
DROP POLICY IF EXISTS "message_media_service_all" ON storage.objects;
-- No broad public policies — app uses service_role for upload + signed URLs.

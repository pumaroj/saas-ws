-- Allow org members to create signed URLs for their message-media objects.
-- Paths are `{organization_id}/...`

DROP POLICY IF EXISTS "message_media_select_member" ON storage.objects;
CREATE POLICY "message_media_select_member" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'message-media'
    AND (storage.foldername(name))[1] IN (
      SELECT id::text FROM public.organizations
      WHERE id IN (SELECT public.user_org_ids())
    )
  );

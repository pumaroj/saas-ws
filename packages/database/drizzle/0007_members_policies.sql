-- Allow owners/admins to manage org memberships (in addition to self-bootstrap insert)

CREATE OR REPLACE FUNCTION public.user_is_org_admin(target_org uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    WHERE om.organization_id = target_org
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND om.role IN ('owner', 'admin')
  );
$$;

REVOKE ALL ON FUNCTION public.user_is_org_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_is_org_admin(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "members_insert_admin" ON organization_members;
CREATE POLICY "members_insert_admin" ON organization_members
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "members_update_admin" ON organization_members;
CREATE POLICY "members_update_admin" ON organization_members
  FOR UPDATE TO authenticated
  USING (public.user_is_org_admin(organization_id));

DROP POLICY IF EXISTS "members_delete_admin" ON organization_members;
CREATE POLICY "members_delete_admin" ON organization_members
  FOR DELETE TO authenticated
  USING (public.user_is_org_admin(organization_id));

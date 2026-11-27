-- Fix recursive RLS on organization_members + helpers for org access

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE OR REPLACE FUNCTION public.user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = auth.uid() AND status = 'active';
$$;

REVOKE ALL ON FUNCTION public.user_org_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_org_ids() TO authenticated;

DROP POLICY IF EXISTS "members_select_same_org" ON organization_members;
CREATE POLICY "members_select_own_or_peers" ON organization_members
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR organization_id IN (SELECT public.user_org_ids())
  );

DROP POLICY IF EXISTS "orgs_select_member" ON organizations;
CREATE POLICY "orgs_select_member" ON organizations
  FOR SELECT TO authenticated
  USING (id IN (SELECT public.user_org_ids()));

DROP POLICY IF EXISTS "orgs_update_admin" ON organizations;
CREATE POLICY "orgs_update_admin" ON organizations
  FOR UPDATE TO authenticated
  USING (
    id IN (
      SELECT om.organization_id
      FROM public.organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role IN ('owner', 'admin')
    )
  );

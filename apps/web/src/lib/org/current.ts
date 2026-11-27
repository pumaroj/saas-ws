import { createClient } from "@/lib/supabase/server";

export type CurrentOrg = {
  organizationId: string;
  name: string;
  slug: string;
  role: string;
};

export async function getCurrentOrg(): Promise<CurrentOrg | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id, role, organizations ( id, name, slug )")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (!membership?.organization_id) return null;

  const org = membership.organizations as
    | { id: string; name: string; slug: string }
    | { id: string; name: string; slug: string }[]
    | null;

  const row = Array.isArray(org) ? org[0] : org;
  if (!row) return null;

  return {
    organizationId: row.id,
    name: row.name,
    slug: row.slug,
    role: membership.role,
  };
}

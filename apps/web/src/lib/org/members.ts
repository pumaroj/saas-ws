"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { ROLES, type Role } from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";

export type MemberRow = {
  membershipId: string;
  userId: string;
  role: string;
  status: string;
  displayName: string | null;
  email: string | null;
  createdAt: string;
};

export type ActionResult =
  | { ok: true; tempPassword?: string }
  | { ok: false; error: string };

function canManage(role: string) {
  return role === "owner" || role === "admin";
}

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

async function findAuthUserIdByEmail(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
): Promise<string | null> {
  // Paginate lightly — fine for SMB orgs
  for (let page = 1; page <= 5; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw error;
    const hit = data.users.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase(),
    );
    if (hit) return hit.id;
    if (data.users.length < 200) break;
  }
  return null;
}

export async function listMembers(): Promise<MemberRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const admin = createAdminClient();
  const { data: members, error } = await admin
    .from("organization_members")
    .select("id, user_id, role, status, created_at, profiles ( display_name )")
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: true });

  if (error || !members) return [];

  const rows: MemberRow[] = [];
  for (const m of members) {
    const profileRaw = m.profiles as
      | { display_name: string | null }
      | { display_name: string | null }[]
      | null;
    const profile = Array.isArray(profileRaw) ? profileRaw[0] : profileRaw;

    let email: string | null = null;
    try {
      const { data } = await admin.auth.admin.getUserById(m.user_id);
      email = data.user?.email ?? null;
    } catch {
      email = null;
    }

    rows.push({
      membershipId: m.id,
      userId: m.user_id,
      role: m.role,
      status: m.status,
      displayName: profile?.display_name ?? null,
      email,
      createdAt: m.created_at,
    });
  }
  return rows;
}

export async function inviteMemberAction(input: {
  email: string;
  role: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (!canManage(org.role)) {
    return { ok: false, error: "Solo owner/admin pueden invitar." };
  }

  const email = input.email.trim().toLowerCase();
  if (!email.includes("@")) return { ok: false, error: "Email no válido." };

  let role = input.role;
  if (!isRole(role)) role = "agent";
  if (role === "owner" && org.role !== "owner") {
    return { ok: false, error: "Solo el owner puede asignar rol owner." };
  }

  const admin = createAdminClient();
  let userId: string | null = null;
  let tempPassword: string | undefined;

  try {
    userId = await findAuthUserIdByEmail(admin, email);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error buscando usuario",
    };
  }

  if (!userId) {
    tempPassword = randomBytes(9).toString("base64url").slice(0, 12);
    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { locale: "es" },
      });
    if (createError || !created.user) {
      return {
        ok: false,
        error: createError?.message ?? "No se pudo crear el usuario.",
      };
    }
    userId = created.user.id;
  }

  await admin.from("profiles").upsert({
    id: userId,
    display_name: email.split("@")[0] ?? null,
    locale: "es",
  });

  const { data: existing } = await admin
    .from("organization_members")
    .select("id, status")
    .eq("organization_id", org.organizationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    const { error } = await admin
      .from("organization_members")
      .update({
        role,
        status: "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await admin.from("organization_members").insert({
      organization_id: org.organizationId,
      user_id: userId,
      role,
      status: "active",
    });
    if (error) return { ok: false, error: error.message };
  }

  revalidatePath("/settings/members");
  return { ok: true, tempPassword };
}

export async function updateMemberRoleAction(input: {
  membershipId: string;
  role: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (!canManage(org.role)) {
    return { ok: false, error: "Solo owner/admin." };
  }
  if (!isRole(input.role)) return { ok: false, error: "Rol inválido." };
  if (input.role === "owner" && org.role !== "owner") {
    return { ok: false, error: "Solo el owner puede asignar owner." };
  }

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("organization_members")
    .select("id, user_id, role")
    .eq("id", input.membershipId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!row) return { ok: false, error: "Miembro no encontrado." };
  if (row.role === "owner" && org.role !== "owner") {
    return { ok: false, error: "No puedes cambiar al owner." };
  }

  const { error } = await admin
    .from("organization_members")
    .update({
      role: input.role,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.membershipId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings/members");
  return { ok: true };
}

export async function removeMemberAction(
  membershipId: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (!canManage(org.role)) {
    return { ok: false, error: "Solo owner/admin." };
  }

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("organization_members")
    .select("id, user_id, role")
    .eq("id", membershipId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!row) return { ok: false, error: "Miembro no encontrado." };
  if (row.role === "owner") {
    return { ok: false, error: "No se puede eliminar al owner." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user && row.user_id === user.id) {
    return { ok: false, error: "No puedes eliminarte a ti mismo." };
  }

  const { error } = await admin
    .from("organization_members")
    .delete()
    .eq("id", membershipId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings/members");
  return { ok: true };
}

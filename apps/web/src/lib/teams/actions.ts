"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type TeamRow = {
  id: string;
  name: string;
  description: string | null;
  memberIds: string[];
  memberCount: number;
};

function revalidate() {
  revalidatePath("/settings/teams");
  revalidatePath("/conversations");
}

export async function listTeams(): Promise<TeamRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data: teams, error } = await supabase
    .from("teams")
    .select("id, name, description")
    .eq("organization_id", org.organizationId)
    .order("name");

  if (error || !teams?.length) return [];

  const ids = teams.map((t) => t.id);
  const { data: members } = await supabase
    .from("team_members")
    .select("team_id, user_id")
    .in("team_id", ids);

  const byTeam = new Map<string, string[]>();
  for (const m of members ?? []) {
    const list = byTeam.get(m.team_id) ?? [];
    list.push(m.user_id);
    byTeam.set(m.team_id, list);
  }

  return teams.map((t) => {
    const memberIds = byTeam.get(t.id) ?? [];
    return {
      id: t.id,
      name: t.name,
      description: t.description,
      memberIds,
      memberCount: memberIds.length,
    };
  });
}

export async function createTeamAction(input: {
  name: string;
  description?: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Nombre corto." };

  const supabase = await createClient();
  const { error } = await supabase.from("teams").insert({
    organization_id: org.organizationId,
    name,
    description: input.description?.trim() || null,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Ya existe un equipo con ese nombre." };
    }
    return { ok: false, error: error.message };
  }

  revalidate();
  return { ok: true };
}

export async function deleteTeamAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("teams")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true };
}

export async function setTeamMembersAction(
  teamId: string,
  userIds: string[],
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { data: team } = await supabase
    .from("teams")
    .select("id")
    .eq("id", teamId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!team) return { ok: false, error: "Equipo no encontrado." };

  const unique = [...new Set(userIds.filter(Boolean))];

  await supabase.from("team_members").delete().eq("team_id", teamId);

  if (unique.length) {
    const { error } = await supabase.from("team_members").insert(
      unique.map((user_id) => ({ team_id: teamId, user_id })),
    );
    if (error) return { ok: false, error: error.message };
  }

  revalidate();
  return { ok: true };
}

export async function assignConversationTeamAction(
  conversationId: string,
  teamId: string | null,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();

  if (teamId) {
    const { data: team } = await supabase
      .from("teams")
      .select("id")
      .eq("id", teamId)
      .eq("organization_id", org.organizationId)
      .maybeSingle();
    if (!team) return { ok: false, error: "Equipo no encontrado." };
  }

  const { error } = await supabase
    .from("conversations")
    .update({
      team_id: teamId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/conversations");
  return { ok: true };
}

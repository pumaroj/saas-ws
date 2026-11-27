"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type AssignmentSettings = {
  mode: "manual" | "round_robin";
};

export async function getAssignmentSettings(): Promise<AssignmentSettings> {
  const org = await getCurrentOrg();
  if (!org) return { mode: "manual" };

  const supabase = await createClient();
  const { data } = await supabase
    .from("assignment_settings")
    .select("mode")
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  return {
    mode: data?.mode === "round_robin" ? "round_robin" : "manual",
  };
}

export async function updateAssignmentModeAction(
  mode: "manual" | "round_robin",
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  if (mode !== "manual" && mode !== "round_robin") {
    return { ok: false, error: "Modo inválido." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("assignment_settings").upsert(
    {
      organization_id: org.organizationId,
      mode,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/members");
  return { ok: true };
}

/**
 * Round-robin assign for inbox (works even if mode is manual — explicit action).
 */
export async function assignRoundRobinAction(
  conversationId: string,
): Promise<ActionResult & { assigneeId?: string | null }> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const admin = createAdminClient();
  const { data: members } = await admin
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", org.organizationId)
    .eq("status", "active")
    .in("role", ["owner", "admin", "agent"])
    .order("user_id", { ascending: true });

  let agents = (members ?? []).map((m) => m.user_id);
  if (!agents.length) {
    return { ok: false, error: "No hay agentes activos." };
  }

  const supabase = await createClient();
  const { data: conv } = await supabase
    .from("conversations")
    .select("id, assignee_id, team_id")
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!conv) return { ok: false, error: "Conversación no encontrada." };
  if (conv.assignee_id) {
    return { ok: false, error: "Ya está asignada. Desasigna primero." };
  }

  if (conv.team_id) {
    const { data: tm } = await supabase
      .from("team_members")
      .select("user_id")
      .eq("team_id", conv.team_id);
    const inTeam = new Set((tm ?? []).map((r) => r.user_id));
    const filtered = agents.filter((id) => inTeam.has(id));
    if (filtered.length) agents = filtered;
  }

  const { data: settings } = await supabase
    .from("assignment_settings")
    .select("last_assignee_id")
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  const last = settings?.last_assignee_id ?? null;
  let next = agents[0];
  if (last) {
    const idx = agents.indexOf(last);
    next = agents[idx < 0 ? 0 : (idx + 1) % agents.length];
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("conversations")
    .update({ assignee_id: next, updated_at: now })
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId)
    .is("assignee_id", null);

  if (error) return { ok: false, error: error.message };

  await supabase.from("assignment_settings").upsert(
    {
      organization_id: org.organizationId,
      last_assignee_id: next,
      updated_at: now,
    },
    { onConflict: "organization_id" },
  );

  revalidatePath("/conversations");
  return { ok: true, assigneeId: next };
}

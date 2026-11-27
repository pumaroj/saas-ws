"use server";

import { createClient } from "@/lib/supabase/server";
import { createDb, runAutomations, type AutomationEvent } from "@nucleoflow/database";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type AutomationRow = {
  id: string;
  name: string;
  event: string;
  conditions: { type: string; value?: string }[];
  actions: { type: string; value?: string }[];
  enabled: boolean;
};

export type ActionResult = { ok: true } | { ok: false; error: string };

const EVENTS: AutomationEvent[] = [
  "message.inbound",
  "conversation.created",
  "conversation.status_changed",
];

export async function listAutomations(): Promise<AutomationRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("automations")
    .select("id, name, event, conditions, actions, enabled")
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    event: r.event,
    conditions: (r.conditions as AutomationRow["conditions"]) ?? [],
    actions: (r.actions as AutomationRow["actions"]) ?? [],
    enabled: Boolean(r.enabled),
  }));
}

export async function createAutomationAction(input: {
  name: string;
  event: string;
  conditionType: string;
  conditionValue: string;
  actionType: string;
  actionValue: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Nombre corto." };
  if (!EVENTS.includes(input.event as AutomationEvent)) {
    return { ok: false, error: "Evento no válido." };
  }

  const conditions =
    input.conditionType === "always"
      ? [{ type: "always" }]
      : [
          {
            type: input.conditionType,
            value: input.conditionValue.trim(),
          },
        ];

  const actions = [
    {
      type: input.actionType,
      value: input.actionValue.trim() || undefined,
    },
  ];

  const supabase = await createClient();
  const { error } = await supabase.from("automations").insert({
    organization_id: org.organizationId,
    name,
    event: input.event,
    conditions,
    actions,
    enabled: true,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/automations");
  return { ok: true };
}

export async function toggleAutomationAction(
  id: string,
  enabled: boolean,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("automations")
    .update({ enabled, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/automations");
  return { ok: true };
}

export async function deleteAutomationAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("automations")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/automations");
  return { ok: true };
}

/** Fire rules via Drizzle (DATABASE_URL). Soft-fail if DB URL missing. */
export async function triggerAutomations(ctx: {
  organizationId: string;
  conversationId: string;
  event: AutomationEvent;
  messageBody?: string | null;
  status?: string | null;
}): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  try {
    const db = createDb(url);
    await runAutomations(db, ctx);
  } catch {
    // Don't break inbox if automations table missing / DB down
  }
}

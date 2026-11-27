"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type AssistantRow = {
  id: string;
  name: string;
  systemPrompt: string;
  model: string;
  knowledgeBaseId: string | null;
  isDefault: boolean;
  enabled: boolean;
};

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export async function listAssistants(): Promise<AssistantRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assistants")
    .select(
      "id, name, system_prompt, model, knowledge_base_id, is_default, enabled",
    )
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    systemPrompt: a.system_prompt,
    model: a.model,
    knowledgeBaseId: a.knowledge_base_id,
    isDefault: Boolean(a.is_default),
    enabled: Boolean(a.enabled),
  }));
}

export async function upsertAssistantAction(input: {
  id?: string;
  name: string;
  systemPrompt: string;
  model: string;
  knowledgeBaseId: string | null;
  isDefault: boolean;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const name = input.name.trim();
  const systemPrompt = input.systemPrompt.trim();
  if (name.length < 2) return { ok: false, error: "Nombre corto." };
  if (!systemPrompt) return { ok: false, error: "Prompt vacío." };

  const supabase = await createClient();

  if (input.isDefault) {
    await supabase
      .from("assistants")
      .update({ is_default: false })
      .eq("organization_id", org.organizationId);
  }

  if (input.id) {
    const { error } = await supabase
      .from("assistants")
      .update({
        name,
        system_prompt: systemPrompt,
        model: input.model || "gpt-4o-mini",
        knowledge_base_id: input.knowledgeBaseId,
        is_default: input.isDefault,
        updated_at: new Date().toISOString(),
      })
      .eq("id", input.id)
      .eq("organization_id", org.organizationId);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/assistants");
    return { ok: true, id: input.id };
  }

  const { data, error } = await supabase
    .from("assistants")
    .insert({
      organization_id: org.organizationId,
      name,
      system_prompt: systemPrompt,
      model: input.model || "gpt-4o-mini",
      knowledge_base_id: input.knowledgeBaseId,
      is_default: input.isDefault,
      enabled: true,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/assistants");
  return { ok: true, id: data.id };
}

export async function deleteAssistantAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("assistants")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/assistants");
  return { ok: true };
}

"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type TagItem = {
  id: string;
  name: string;
  color: string;
};

export type ActionResult = { ok: true } | { ok: false; error: string };

const TAG_COLORS = [
  "#25d366",
  "#128c7e",
  "#465fff",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#64748b",
];

export async function listOrgTags(): Promise<TagItem[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .select("id, name, color")
    .eq("organization_id", org.organizationId)
    .order("name");
  if (error) return [];
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
  }));
}

/** Map conversationId → tags */
export async function listConversationTagsMap(
  conversationIds: string[],
): Promise<Record<string, TagItem[]>> {
  const map: Record<string, TagItem[]> = {};
  if (conversationIds.length === 0) return map;

  const org = await getCurrentOrg();
  if (!org) return map;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversation_tags")
    .select("conversation_id, tags ( id, name, color )")
    .in("conversation_id", conversationIds);

  if (error) return map;

  for (const row of data ?? []) {
    const tagRaw = row.tags as
      | { id: string; name: string; color: string }
      | { id: string; name: string; color: string }[]
      | null;
    const tag = Array.isArray(tagRaw) ? tagRaw[0] : tagRaw;
    if (!tag) continue;
    const list = map[row.conversation_id] ?? [];
    list.push({ id: tag.id, name: tag.name, color: tag.color });
    map[row.conversation_id] = list;
  }
  return map;
}

export async function createAndAttachTagAction(
  conversationId: string,
  name: string,
): Promise<ActionResult> {
  const label = name.trim().slice(0, 64);
  if (!label) return { ok: false, error: "Nombre vacío." };

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const color = TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)]!;

  const { data: existing } = await supabase
    .from("tags")
    .select("id")
    .eq("organization_id", org.organizationId)
    .ilike("name", label)
    .maybeSingle();

  let tagId = existing?.id as string | undefined;

  if (!tagId) {
    const { data: created, error } = await supabase
      .from("tags")
      .insert({
        organization_id: org.organizationId,
        name: label,
        color,
      })
      .select("id")
      .single();
    if (error || !created) {
      return { ok: false, error: error?.message ?? "No se pudo crear el tag." };
    }
    tagId = created.id;
  }

  const { error: linkError } = await supabase.from("conversation_tags").upsert({
    conversation_id: conversationId,
    tag_id: tagId,
  });

  if (linkError) return { ok: false, error: linkError.message };
  revalidatePath("/conversations");
  return { ok: true };
}

export async function attachTagAction(
  conversationId: string,
  tagId: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const { error } = await supabase.from("conversation_tags").upsert({
    conversation_id: conversationId,
    tag_id: tagId,
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/conversations");
  return { ok: true };
}

export async function detachTagAction(
  conversationId: string,
  tagId: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("conversation_tags")
    .delete()
    .eq("conversation_id", conversationId)
    .eq("tag_id", tagId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/conversations");
  return { ok: true };
}

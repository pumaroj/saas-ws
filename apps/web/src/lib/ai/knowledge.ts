"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type KnowledgeBaseRow = {
  id: string;
  name: string;
  documentCount: number;
};

export type KnowledgeDocRow = {
  id: string;
  knowledgeBaseId: string;
  title: string;
  body: string;
  status: string;
};

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export async function listKnowledgeBases(): Promise<KnowledgeBaseRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data: bases, error } = await supabase
    .from("knowledge_bases")
    .select("id, name")
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });
  if (error || !bases) return [];

  const rows: KnowledgeBaseRow[] = [];
  for (const b of bases) {
    const { count } = await supabase
      .from("knowledge_documents")
      .select("id", { count: "exact", head: true })
      .eq("knowledge_base_id", b.id);
    rows.push({ id: b.id, name: b.name, documentCount: count ?? 0 });
  }
  return rows;
}

export async function listKnowledgeDocuments(
  knowledgeBaseId?: string,
): Promise<KnowledgeDocRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  let q = supabase
    .from("knowledge_documents")
    .select("id, knowledge_base_id, title, body, status")
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });
  if (knowledgeBaseId) q = q.eq("knowledge_base_id", knowledgeBaseId);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? []).map((d) => ({
    id: d.id,
    knowledgeBaseId: d.knowledge_base_id,
    title: d.title,
    body: d.body,
    status: d.status,
  }));
}

export async function createKnowledgeBaseAction(
  name: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  const trimmed = name.trim();
  if (trimmed.length < 2) return { ok: false, error: "Nombre corto." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("knowledge_bases")
    .insert({ organization_id: org.organizationId, name: trimmed })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };
  revalidatePath("/knowledge");
  revalidatePath("/assistants");
  return { ok: true, id: data.id };
}

export async function addKnowledgeDocumentAction(input: {
  knowledgeBaseId: string;
  title: string;
  body: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) return { ok: false, error: "Título y contenido requeridos." };

  const supabase = await createClient();
  const { data: kb } = await supabase
    .from("knowledge_bases")
    .select("id")
    .eq("id", input.knowledgeBaseId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();
  if (!kb) return { ok: false, error: "Base no encontrada." };

  const { error } = await supabase.from("knowledge_documents").insert({
    knowledge_base_id: kb.id,
    organization_id: org.organizationId,
    title,
    body,
    status: "ready",
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/knowledge");
  return { ok: true };
}

export async function deleteKnowledgeDocumentAction(
  id: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("knowledge_documents")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/knowledge");
  return { ok: true };
}

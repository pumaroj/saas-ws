"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { openSecret } from "@nucleoflow/database";
import { metaListTemplates } from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";

export type TemplateRow = {
  id: string;
  name: string;
  language: string;
  category: string;
  status: string;
  body: string;
  metaTemplateId?: string | null;
};

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

export type SyncResult =
  | { ok: true; created: number; updated: number; total: number }
  | { ok: false; error: string };

export async function listTemplates(): Promise<TemplateRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("message_templates")
    .select("id, name, language, category, status, body, meta_template_id")
    .eq("organization_id", org.organizationId)
    .order("name");
  if (error) return [];
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    language: row.language,
    category: row.category,
    status: row.status,
    body: row.body,
    metaTemplateId: row.meta_template_id,
  }));
}

/**
 * Pull templates from the first active Meta Cloud channel that has WABA + token.
 */
export async function syncMetaTemplatesAction(): Promise<SyncResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { data: channel } = await supabase
    .from("channels")
    .select("id, waba_id, phone_number_id, status")
    .eq("organization_id", org.organizationId)
    .eq("type", "whatsapp_cloud")
    .not("waba_id", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!channel?.waba_id) {
    return {
      ok: false,
      error:
        "Necesitas un canal Meta Cloud con WABA ID. Configúralo en Canales.",
    };
  }

  const admin = createAdminClient();
  const { data: creds } = await admin
    .from("channel_credentials")
    .select("access_token_ciphertext")
    .eq("channel_id", channel.id)
    .maybeSingle();

  if (!creds?.access_token_ciphertext) {
    return {
      ok: false,
      error: "Canal Cloud sin access token. Guárdalo en Canales.",
    };
  }

  const listed = await metaListTemplates({
    accessToken: openSecret(creds.access_token_ciphertext),
    wabaId: channel.waba_id,
    apiVersion: process.env.META_GRAPH_API_VERSION,
  });

  if (!listed.ok) {
    return { ok: false, error: listed.error };
  }

  let created = 0;
  let updated = 0;
  const now = new Date().toISOString();

  for (const t of listed.templates) {
    const { data: existing } = await supabase
      .from("message_templates")
      .select("id")
      .eq("organization_id", org.organizationId)
      .eq("name", t.name)
      .eq("language", t.language)
      .maybeSingle();

    const row = {
      organization_id: org.organizationId,
      name: t.name,
      language: t.language,
      category: t.category,
      status: t.status,
      body: t.body,
      meta_template_id: t.metaTemplateId || null,
      updated_at: now,
    };

    if (existing) {
      const { error } = await supabase
        .from("message_templates")
        .update(row)
        .eq("id", existing.id);
      if (!error) updated += 1;
    } else {
      const { error } = await supabase.from("message_templates").insert(row);
      if (!error) created += 1;
    }
  }

  revalidatePath("/templates");
  revalidatePath("/conversations");
  return {
    ok: true,
    created,
    updated,
    total: listed.templates.length,
  };
}

export async function createTemplateAction(input: {
  name: string;
  language: string;
  category: string;
  body: string;
  status: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const name = input.name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 128);
  const body = input.body.trim();
  if (!name) return { ok: false, error: "Nombre inválido (usa snake_case)." };
  if (!body) return { ok: false, error: "Cuerpo vacío." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("message_templates")
    .insert({
      organization_id: org.organizationId,
      name,
      language: input.language || "es",
      category: input.category || "UTILITY",
      status: input.status || "draft",
      body,
    })
    .select("id")
    .single();

  if (error) {
    if (error.message.toLowerCase().includes("duplicate")) {
      return { ok: false, error: "Ya existe esa plantilla + idioma." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/templates");
  revalidatePath("/conversations");
  return { ok: true, id: data.id };
}

export async function deleteTemplateAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("message_templates")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/templates");
  revalidatePath("/conversations");
  return { ok: true };
}

/** Hours since last inbound customer message (null = never). */
export async function getHoursSinceLastInbound(
  conversationId: string,
): Promise<number | null> {
  const org = await getCurrentOrg();
  if (!org) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("messages")
    .select("created_at")
    .eq("organization_id", org.organizationId)
    .eq("conversation_id", conversationId)
    .eq("direction", "inbound")
    .eq("is_internal", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!data?.created_at) return null;
  const ms = Date.now() - new Date(data.created_at).getTime();
  return ms / (1000 * 60 * 60);
}

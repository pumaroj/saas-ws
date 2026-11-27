"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { sealSecret } from "@nucleoflow/database";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function configureEvolutionChannelAction(
  formData: FormData,
): Promise<ActionResult> {
  const channelId = String(formData.get("channel_id") ?? "").trim();
  const baseUrl = String(formData.get("base_url") ?? "").trim().replace(/\/+$/, "");
  const apiKey = String(formData.get("api_key") ?? "").trim();
  const instance = String(formData.get("instance") ?? "").trim();
  const webhookSecret = String(formData.get("webhook_secret") ?? "").trim() || null;

  if (!channelId) return { ok: false, error: "Canal inválido." };
  if (!baseUrl.startsWith("http")) {
    return { ok: false, error: "Base URL debe empezar por http(s)://" };
  }
  if (!apiKey) return { ok: false, error: "API key obligatoria." };
  if (!instance) return { ok: false, error: "Nombre de instancia obligatorio." };

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { data: channel } = await supabase
    .from("channels")
    .select("id, type, organization_id")
    .eq("id", channelId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!channel || channel.type !== "whatsapp_evolution") {
    return { ok: false, error: "Canal Evolution no encontrado." };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("channel_credentials")
    .select("id")
    .eq("channel_id", channelId)
    .maybeSingle();

  const row = {
    channel_id: channelId,
    provider_base_url: baseUrl,
    provider_instance: instance,
    access_token_ciphertext: sealSecret(apiKey),
    webhook_secret: webhookSecret,
    updated_at: new Date().toISOString(),
  };

  const { error: credError } = existing
    ? await admin.from("channel_credentials").update(row).eq("id", existing.id)
    : await admin.from("channel_credentials").insert(row);

  if (credError) return { ok: false, error: credError.message };

  const { error: chError } = await supabase
    .from("channels")
    .update({ status: "active", updated_at: new Date().toISOString() })
    .eq("id", channelId);

  if (chError) return { ok: false, error: chError.message };

  revalidatePath("/channels");
  return { ok: true };
}

"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { sealSecret } from "@nucleoflow/database";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Save Meta Cloud access token + phone_number_id / WABA on a channel. */
export async function configureCloudChannelAction(
  formData: FormData,
): Promise<ActionResult> {
  const channelId = String(formData.get("channel_id") ?? "").trim();
  const accessToken = String(formData.get("access_token") ?? "").trim();
  const phoneNumberId = String(formData.get("phone_number_id") ?? "").trim();
  const phoneE164 = String(formData.get("phone_e164") ?? "").trim() || null;
  const wabaId = String(formData.get("waba_id") ?? "").trim() || null;

  if (!channelId) return { ok: false, error: "Canal inválido." };
  if (!accessToken) return { ok: false, error: "Access token obligatorio." };
  if (!phoneNumberId) {
    return { ok: false, error: "Phone number ID obligatorio." };
  }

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

  if (!channel || channel.type !== "whatsapp_cloud") {
    return { ok: false, error: "Canal Meta Cloud no encontrado." };
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("channel_credentials")
    .select("id")
    .eq("channel_id", channelId)
    .maybeSingle();

  const credRow = {
    channel_id: channelId,
    access_token_ciphertext: sealSecret(accessToken),
    updated_at: new Date().toISOString(),
  };

  const { error: credError } = existing
    ? await admin.from("channel_credentials").update(credRow).eq("id", existing.id)
    : await admin.from("channel_credentials").insert(credRow);

  if (credError) return { ok: false, error: credError.message };

  const { error: chError } = await supabase
    .from("channels")
    .update({
      phone_number_id: phoneNumberId,
      phone_e164: phoneE164,
      waba_id: wabaId,
      status: "active",
      updated_at: new Date().toISOString(),
    })
    .eq("id", channelId);

  if (chError) return { ok: false, error: chError.message };

  revalidatePath("/channels");
  return { ok: true };
}

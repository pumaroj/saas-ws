"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { sealSecret } from "@nucleoflow/database";
import {
  metaExchangeEmbeddedCode,
  metaListPhoneNumbers,
} from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";

export type EmbeddedSignupResult =
  | {
      ok: true;
      channelId: string;
      phoneNumberId: string;
      wabaId: string;
    }
  | { ok: false; error: string };

function toE164ish(display: string | null): string | null {
  if (!display) return null;
  const digits = display.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `+${digits}`;
}

/**
 * Completes Meta Embedded Signup: exchange code → business token → save channel.
 * Session fields (waba / phone) come from the WA_EMBEDDED_SIGNUP message event.
 */
export async function completeEmbeddedSignupAction(input: {
  code: string;
  channelId?: string | null;
  wabaId: string;
  phoneNumberId: string;
  businessId?: string | null;
}): Promise<EmbeddedSignupResult> {
  const code = input.code.trim();
  const wabaId = input.wabaId.trim();
  const phoneNumberId = input.phoneNumberId.trim();

  if (!code) return { ok: false, error: "Falta el code de Embedded Signup." };
  if (!wabaId || !phoneNumberId) {
    return {
      ok: false,
      error:
        "Faltan waba_id / phone_number_id del session info. Reintenta el flujo.",
    };
  }

  const appId = process.env.META_APP_ID || process.env.NEXT_PUBLIC_META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!appId || !appSecret) {
    return {
      ok: false,
      error: "Configura META_APP_ID y META_APP_SECRET en el servidor.",
    };
  }

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const exchanged = await metaExchangeEmbeddedCode({
    appId,
    appSecret,
    code,
    apiVersion: process.env.META_GRAPH_API_VERSION,
  });
  if (!exchanged.ok) return { ok: false, error: exchanged.error };

  let phoneE164: string | null = null;
  const phones = await metaListPhoneNumbers({
    accessToken: exchanged.accessToken,
    wabaId,
    apiVersion: process.env.META_GRAPH_API_VERSION,
  });
  if (phones.ok) {
    const match =
      phones.phones.find((p) => p.id === phoneNumberId) ?? phones.phones[0];
    phoneE164 = toE164ish(match?.displayPhoneNumber ?? null);
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  const now = new Date().toISOString();
  let channelId = input.channelId?.trim() || "";

  if (channelId) {
    const { data: channel } = await supabase
      .from("channels")
      .select("id, type")
      .eq("id", channelId)
      .eq("organization_id", org.organizationId)
      .maybeSingle();
    if (!channel || channel.type !== "whatsapp_cloud") {
      return { ok: false, error: "Canal Cloud no encontrado." };
    }
  } else {
    const { data: created, error: createError } = await supabase
      .from("channels")
      .insert({
        organization_id: org.organizationId,
        type: "whatsapp_cloud",
        name: "WhatsApp Cloud",
        status: "pending",
        phone_number_id: phoneNumberId,
        waba_id: wabaId,
        phone_e164: phoneE164,
        meta_business_id: input.businessId?.trim() || null,
      })
      .select("id")
      .single();
    if (createError || !created) {
      return {
        ok: false,
        error: createError?.message ?? "No se pudo crear el canal.",
      };
    }
    channelId = created.id;
  }

  const { data: existing } = await admin
    .from("channel_credentials")
    .select("id")
    .eq("channel_id", channelId)
    .maybeSingle();

  const credRow = {
    channel_id: channelId,
    access_token_ciphertext: sealSecret(exchanged.accessToken),
    token_expires_at: exchanged.expiresIn
      ? new Date(Date.now() + exchanged.expiresIn * 1000).toISOString()
      : null,
    updated_at: now,
  };

  const { error: credError } = existing
    ? await admin.from("channel_credentials").update(credRow).eq("id", existing.id)
    : await admin.from("channel_credentials").insert(credRow);

  if (credError) return { ok: false, error: credError.message };

  const { error: chError } = await supabase
    .from("channels")
    .update({
      phone_number_id: phoneNumberId,
      waba_id: wabaId,
      phone_e164: phoneE164,
      meta_business_id: input.businessId?.trim() || null,
      status: "active",
      updated_at: now,
    })
    .eq("id", channelId)
    .eq("organization_id", org.organizationId);

  if (chError) return { ok: false, error: chError.message };

  revalidatePath("/channels");
  revalidatePath("/templates");
  return { ok: true, channelId, phoneNumberId, wabaId };
}

"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import {
  CHANNEL_TYPES,
  isUnofficialChannelType,
  type ChannelType,
} from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";

export type ChannelActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function createWhatsAppChannelAction(
  formData: FormData,
): Promise<ChannelActionResult> {
  const name = String(formData.get("name") ?? "").trim();
  const typeRaw = String(formData.get("type") ?? "whatsapp_cloud").trim();
  const phoneNumberId = String(formData.get("phone_number_id") ?? "").trim() || null;
  const phoneE164 = String(formData.get("phone_e164") ?? "").trim() || null;
  const wabaId = String(formData.get("waba_id") ?? "").trim() || null;
  const acceptRisk = String(formData.get("accept_risk") ?? "") === "on";

  if (name.length < 2) {
    return { ok: false, error: "Pon un nombre para el canal (mín. 2 caracteres)." };
  }

  if (!(CHANNEL_TYPES as readonly string[]).includes(typeRaw)) {
    return { ok: false, error: "Tipo de canal no válido." };
  }
  const type = typeRaw as ChannelType;

  if (isUnofficialChannelType(type) && !acceptRisk) {
    return {
      ok: false,
      error:
        "Debes aceptar el riesgo (ban / ToS) para canales Evolution o Baileys.",
    };
  }

  const org = await getCurrentOrg();
  if (!org) {
    return { ok: false, error: "No hay organización activa." };
  }
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin pueden añadir canales." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("channels").insert({
    organization_id: org.organizationId,
    type,
    name,
    status: type === "whatsapp_cloud" && phoneNumberId ? "pending" : "draft",
    phone_number_id: phoneNumberId,
    phone_e164: phoneE164,
    waba_id: wabaId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/channels");
  return { ok: true };
}

"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function createContactAction(formData: FormData): Promise<ActionResult> {
  const displayName = String(formData.get("display_name") ?? "").trim() || null;
  let phone = String(formData.get("phone_e164") ?? "").trim().replace(/\s+/g, "");

  if (!phone) {
    return { ok: false, error: "El teléfono es obligatorio." };
  }
  if (!phone.startsWith("+")) {
    phone = `+${phone}`;
  }

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const { error } = await supabase.from("contacts").insert({
    organization_id: org.organizationId,
    phone_e164: phone,
    display_name: displayName,
  });

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Ya existe un contacto con ese número." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/contacts");
  return { ok: true };
}

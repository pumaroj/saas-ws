"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export async function updateOrganizationAction(
  formData: FormData,
): Promise<ActionResult> {
  const name = String(formData.get("name") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "").trim() || "UTC";
  const locale = String(formData.get("locale") ?? "").trim() || "es";
  const currency = String(formData.get("currency") ?? "").trim() || "EUR";
  const countryCode = String(formData.get("country_code") ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 2) || null;

  if (name.length < 2) {
    return { ok: false, error: "El nombre debe tener al menos 2 caracteres." };
  }

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin pueden editar la organización." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("organizations")
    .update({
      name,
      timezone,
      locale,
      currency,
      country_code: countryCode,
      updated_at: new Date().toISOString(),
    })
    .eq("id", org.organizationId);

  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/organization");
  return { ok: true };
}

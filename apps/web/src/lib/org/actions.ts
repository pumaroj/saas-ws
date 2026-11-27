"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { uniqueSlug } from "@/lib/org/slug";
import { revalidatePath } from "next/cache";

export type CreateOrgResult =
  | { ok: true; organizationId: string }
  | { ok: false; error: string };

/**
 * Bootstrap org with service_role after verifying the signed-in user.
 * Avoids RLS chicken-and-egg on first organization insert.
 */
export async function createOrganizationAction(
  formData: FormData,
): Promise<CreateOrgResult> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) {
    return { ok: false, error: "El nombre debe tener al menos 2 caracteres." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Debes iniciar sesión." };
  }

  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (existing?.organization_id) {
    return { ok: true, organizationId: existing.organization_id };
  }

  const { error: profileError } = await admin.from("profiles").upsert({
    id: user.id,
    display_name:
      (user.user_metadata?.display_name as string | undefined) ??
      user.email?.split("@")[0] ??
      null,
    locale: "es",
  });

  if (profileError) {
    return { ok: false, error: profileError.message };
  }

  const slug = uniqueSlug(name);
  const { data: org, error: orgError } = await admin
    .from("organizations")
    .insert({
      name,
      slug,
      locale: "es",
      timezone: "Europe/Madrid",
      currency: "EUR",
      status: "active",
      onboarding_step: "done",
    })
    .select("id")
    .single();

  if (orgError || !org) {
    return {
      ok: false,
      error: orgError?.message ?? "No se pudo crear la organización.",
    };
  }

  const { error: memberError } = await admin.from("organization_members").insert({
    organization_id: org.id,
    user_id: user.id,
    role: "owner",
    status: "active",
  });

  if (memberError) {
    await admin.from("organizations").delete().eq("id", org.id);
    return { ok: false, error: memberError.message };
  }

  revalidatePath("/");
  return { ok: true, organizationId: org.id };
}

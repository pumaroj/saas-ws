"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type CannedItem = {
  id: string;
  shortCode: string;
  content: string;
};

export type ActionResult = { ok: true } | { ok: false; error: string };

function slugCode(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^\/+/, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9áéíóúñ_-]/gi, "")
    .slice(0, 64);
}

export async function listCannedResponses(): Promise<CannedItem[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("canned_responses")
    .select("id, short_code, content")
    .eq("organization_id", org.organizationId)
    .order("short_code");

  if (error) return [];
  return (data ?? []).map((r) => ({
    id: r.id,
    shortCode: r.short_code,
    content: r.content,
  }));
}

export async function createCannedResponseAction(input: {
  shortCode: string;
  content: string;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const shortCode = slugCode(input.shortCode);
  const content = input.content.trim();
  if (!shortCode) return { ok: false, error: "Código vacío." };
  if (!content) return { ok: false, error: "Contenido vacío." };

  const supabase = await createClient();
  const { error } = await supabase.from("canned_responses").insert({
    organization_id: org.organizationId,
    short_code: shortCode,
    content,
  });

  if (error) {
    if (error.message.toLowerCase().includes("duplicate")) {
      return { ok: false, error: "Ese código ya existe." };
    }
    return { ok: false, error: error.message };
  }

  revalidatePath("/conversations");
  return { ok: true };
}

export async function deleteCannedResponseAction(
  id: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("canned_responses")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/conversations");
  return { ok: true };
}

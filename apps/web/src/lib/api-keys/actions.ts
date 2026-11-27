"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";

export type ActionResult =
  | { ok: true; plaintext?: string; id?: string }
  | { ok: false; error: string };

export type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
};

function revalidate() {
  revalidatePath("/settings/api-keys");
}

function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

function generatePlaintext(): { plaintext: string; prefix: string } {
  const body = randomBytes(24).toString("hex");
  const plaintext = `bc_live_${body}`;
  const prefix = plaintext.slice(0, 16);
  return { plaintext, prefix };
}

export async function listApiKeys(): Promise<ApiKeyRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("org_api_keys")
    .select(
      "id, name, key_prefix, scopes, last_used_at, revoked_at, created_at",
    )
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    keyPrefix: row.key_prefix,
    scopes: (row.scopes as string[]) ?? ["read"],
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  }));
}

export async function createApiKeyAction(input: {
  name: string;
  scopes: string[];
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Nombre corto." };

  const allowed = new Set(["read", "write"]);
  const scopes = input.scopes.filter((s) => allowed.has(s));
  if (!scopes.length) scopes.push("read");

  const { plaintext, prefix } = generatePlaintext();
  const keyHash = hashApiKey(plaintext);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("org_api_keys")
    .insert({
      organization_id: org.organizationId,
      name,
      key_prefix: prefix,
      key_hash: keyHash,
      scopes,
      created_by: user?.id ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "No se pudo crear." };
  }

  revalidate();
  return { ok: true, id: data.id, plaintext };
}

export async function revokeApiKeyAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", org.organizationId)
    .is("revoked_at", null);

  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true };
}

export async function deleteApiKeyAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_api_keys")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true };
}

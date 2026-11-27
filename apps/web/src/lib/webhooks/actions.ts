"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";

export type ActionResult =
  | { ok: true; secret?: string; id?: string }
  | { ok: false; error: string };

export type WebhookRow = {
  id: string;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
  lastStatus: number | null;
  lastError: string | null;
  lastDeliveredAt: string | null;
  createdAt: string;
  /** Masked — full secret only returned on create */
  secretPreview: string;
};

export const WEBHOOK_EVENT_OPTIONS = [
  { value: "message.inbound", label: "Mensaje entrante" },
  { value: "conversation.created", label: "Conversación creada" },
  { value: "conversation.status_changed", label: "Cambio de estado" },
] as const;

function revalidate() {
  revalidatePath("/settings/webhooks");
}

function isHttpsUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

export async function listOrgWebhooks(): Promise<WebhookRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("org_webhooks")
    .select(
      "id, name, url, events, enabled, last_status, last_error, last_delivered_at, created_at, secret",
    )
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    url: row.url,
    events: (row.events as string[]) ?? [],
    enabled: Boolean(row.enabled),
    lastStatus: row.last_status,
    lastError: row.last_error,
    lastDeliveredAt: row.last_delivered_at,
    createdAt: row.created_at,
    secretPreview: row.secret
      ? `${String(row.secret).slice(0, 6)}…`
      : "—",
  }));
}

export async function createOrgWebhookAction(input: {
  name: string;
  url: string;
  events: string[];
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const name = input.name.trim();
  const url = input.url.trim();
  if (name.length < 2) return { ok: false, error: "Nombre corto." };
  if (!isHttpsUrl(url)) {
    return {
      ok: false,
      error: "URL debe ser https:// (o localhost en desarrollo).",
    };
  }

  const allowed = new Set(WEBHOOK_EVENT_OPTIONS.map((e) => e.value));
  const events = input.events.filter((e) => allowed.has(e as never));
  if (!events.length) {
    return { ok: false, error: "Elige al menos un evento." };
  }

  const secret = `whsec_${randomBytes(24).toString("hex")}`;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("org_webhooks")
    .insert({
      organization_id: org.organizationId,
      name,
      url,
      secret,
      events,
      enabled: true,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "No se pudo crear." };
  }

  revalidate();
  return { ok: true, id: data.id, secret };
}

export async function toggleOrgWebhookAction(
  id: string,
  enabled: boolean,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_webhooks")
    .update({ enabled, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true };
}

export async function deleteOrgWebhookAction(id: string): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_webhooks")
    .delete()
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true };
}

export async function rotateOrgWebhookSecretAction(
  id: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const secret = `whsec_${randomBytes(24).toString("hex")}`;
  const supabase = await createClient();
  const { error } = await supabase
    .from("org_webhooks")
    .update({ secret, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidate();
  return { ok: true, secret };
}

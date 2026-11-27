"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { openSecret } from "@nucleoflow/database";
import {
  evolutionSendMedia,
  evolutionSendText,
  metaSendMediaFromUrl,
  metaSendTemplate,
  metaSendText,
} from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";

export type OutboxActionResult =
  | { ok: true; sent: number; failed: number }
  | { ok: false; error: string };

type OutboxRow = {
  id: string;
  organization_id: string;
  channel_id: string | null;
  conversation_id: string | null;
  message_id: string | null;
  idempotency_key: string;
  provider: string;
  kind: string;
  payload: Record<string, unknown>;
  status: string;
  attempts: number;
  max_attempts: number;
};

function backoffMs(attempts: number): number {
  const table = [30_000, 60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];
  return table[Math.min(attempts, table.length - 1)] ?? 60_000;
}

/** Create or reuse an outbox row (idempotent by key). */
export async function upsertOutboxRow(input: {
  organizationId: string;
  channelId: string | null;
  conversationId: string;
  messageId: string | null;
  idempotencyKey: string;
  provider: string;
  kind: string;
  payload: Record<string, unknown>;
}): Promise<{ id: string; alreadySent: boolean } | { error: string }> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("message_outbox")
    .select("id, status, provider_message_id")
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();

  if (existing) {
    if (existing.status === "sent") {
      return { id: existing.id, alreadySent: true };
    }
    return { id: existing.id, alreadySent: false };
  }

  const { data, error } = await supabase
    .from("message_outbox")
    .insert({
      organization_id: input.organizationId,
      channel_id: input.channelId,
      conversation_id: input.conversationId,
      message_id: input.messageId,
      idempotency_key: input.idempotencyKey,
      provider: input.provider,
      kind: input.kind,
      payload: input.payload,
      status: "pending",
      attempts: 0,
    })
    .select("id")
    .single();

  if (error) {
    // Race on unique key
    const { data: again } = await supabase
      .from("message_outbox")
      .select("id, status")
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();
    if (again) {
      return { id: again.id, alreadySent: again.status === "sent" };
    }
    return { error: error.message };
  }

  return { id: data.id, alreadySent: false };
}

export async function markOutboxRowSent(
  outboxId: string,
  messageId: string | null,
  providerMessageId: string | null,
): Promise<void> {
  // Service role: user RLS sometimes leaves messages stuck in "pending"
  // after Meta already accepted the send.
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { error: boxErr } = await admin
    .from("message_outbox")
    .update({
      status: "sent",
      provider_message_id: providerMessageId,
      sent_at: now,
      updated_at: now,
      error_message: null,
      message_id: messageId,
    })
    .eq("id", outboxId);
  if (boxErr) {
    throw new Error(`outbox sent update: ${boxErr.message}`);
  }

  if (messageId) {
    const { error: msgErr } = await admin
      .from("messages")
      .update({
        status: "sent",
        ...(providerMessageId ? { wa_message_id: providerMessageId } : {}),
      })
      .eq("id", messageId);
    if (msgErr) {
      throw new Error(`message sent update: ${msgErr.message}`);
    }
  }
}

export async function markOutboxRowFailed(
  outboxId: string,
  messageId: string | null,
  error: string,
  attempts: number,
  maxAttempts: number,
): Promise<void> {
  const admin = createAdminClient();
  const dead = attempts >= maxAttempts;
  const now = new Date();
  await admin
    .from("message_outbox")
    .update({
      status: dead ? "dead" : "failed",
      attempts,
      error_message: error.slice(0, 2000),
      next_attempt_at: dead
        ? now.toISOString()
        : new Date(now.getTime() + backoffMs(attempts)).toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("id", outboxId);

  if (messageId) {
    await admin
      .from("messages")
      .update({ status: "failed" })
      .eq("id", messageId);
  }
}

async function deliverOutboxRow(
  row: OutboxRow,
): Promise<{ ok: true; messageId: string | null } | { ok: false; error: string }> {
  if (!row.channel_id) {
    return { ok: false, error: "Outbox sin channel_id." };
  }

  const admin = createAdminClient();
  const phone = String(row.payload.phone_e164 ?? "");
  if (!phone) return { ok: false, error: "Payload sin phone_e164." };

  if (row.provider === "meta_whatsapp") {
    const { data: channel } = await admin
      .from("channels")
      .select("phone_number_id")
      .eq("id", row.channel_id)
      .maybeSingle();
    const { data: creds } = await admin
      .from("channel_credentials")
      .select("access_token_ciphertext")
      .eq("channel_id", row.channel_id)
      .maybeSingle();

    if (!creds?.access_token_ciphertext || !channel?.phone_number_id) {
      return { ok: false, error: "Canal Meta Cloud sin token / phone_number_id." };
    }

    const meta = {
      accessToken: openSecret(creds.access_token_ciphertext),
      phoneNumberId: channel.phone_number_id,
      apiVersion: process.env.META_GRAPH_API_VERSION,
    };

    if (row.kind === "template") {
      const name = String(row.payload.template_name ?? "");
      const language = String(row.payload.template_language ?? "es");
      const bodyParams = Array.isArray(row.payload.body_params)
        ? (row.payload.body_params as string[])
        : undefined;
      if (!name) return { ok: false, error: "Payload sin template_name." };
      const sent = await metaSendTemplate(meta, phone, {
        name,
        language,
        bodyParams,
      });
      if (!sent.ok) return { ok: false, error: sent.error };
      return { ok: true, messageId: sent.messageId };
    }

    if (row.kind === "text") {
      const text = String(row.payload.body ?? "");
      if (!text) return { ok: false, error: "Payload sin body." };
      const sent = await metaSendText(meta, phone, text);
      if (!sent.ok) return { ok: false, error: sent.error };
      return { ok: true, messageId: sent.messageId };
    }

    if (row.kind === "media") {
      const mediaUrl = String(row.payload.media_url ?? "");
      const mimeType = String(
        row.payload.mime_type ?? "application/octet-stream",
      );
      const fileName = String(row.payload.file_name ?? "file");
      const caption = String(row.payload.caption ?? "");
      if (!mediaUrl) return { ok: false, error: "Payload sin media_url." };
      const sent = await metaSendMediaFromUrl(meta, phone, {
        mediaUrl,
        mimeType,
        fileName,
        caption: caption || undefined,
      });
      if (!sent.ok) return { ok: false, error: sent.error };
      return { ok: true, messageId: sent.messageId };
    }

    return { ok: false, error: `Kind ${row.kind} no soportado en Meta redrive.` };
  }

  if (row.provider !== "evolution") {
    return { ok: false, error: `Provider ${row.provider} no soportado en redrive.` };
  }

  const { data: creds } = await admin
    .from("channel_credentials")
    .select("provider_base_url, provider_instance, access_token_ciphertext")
    .eq("channel_id", row.channel_id)
    .maybeSingle();

  if (
    !creds?.provider_base_url ||
    !creds.provider_instance ||
    !creds.access_token_ciphertext
  ) {
    return { ok: false, error: "Canal Evolution sin configurar." };
  }

  const evo = {
    baseUrl: creds.provider_base_url,
    apiKey: openSecret(creds.access_token_ciphertext),
    instance: creds.provider_instance,
  };

  if (row.kind === "text" || row.kind === "template") {
    const text = String(row.payload.body ?? "");
    if (!text) return { ok: false, error: "Payload sin body." };
    const sent = await evolutionSendText(evo, phone, text);
    if (!sent.ok) return { ok: false, error: sent.error };
    return { ok: true, messageId: sent.messageId };
  }

  if (row.kind === "media") {
    const mediaUrl = String(row.payload.media_url ?? "");
    const mimeType = String(row.payload.mime_type ?? "application/octet-stream");
    const fileName = String(row.payload.file_name ?? "file");
    const caption = String(row.payload.caption ?? "");
    if (!mediaUrl) return { ok: false, error: "Payload sin media_url." };
    const sent = await evolutionSendMedia(evo, phone, {
      mediaUrl,
      mimeType,
      fileName,
      caption: caption || undefined,
    });
    if (!sent.ok) return { ok: false, error: sent.error };
    return { ok: true, messageId: sent.messageId };
  }

  return { ok: false, error: `Kind ${row.kind} no soportado.` };
}

/** Redrive failed/pending outbox for the current org. */
export async function redriveOrgOutboxAction(): Promise<OutboxActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const supabase = await createClient();
  const now = new Date().toISOString();
  const { data: rows, error } = await supabase
    .from("message_outbox")
    .select(
      "id, organization_id, channel_id, conversation_id, message_id, idempotency_key, provider, kind, payload, status, attempts, max_attempts",
    )
    .eq("organization_id", org.organizationId)
    .in("status", ["pending", "failed"])
    .lte("next_attempt_at", now)
    .order("created_at", { ascending: true })
    .limit(25);

  if (error) return { ok: false, error: error.message };

  let sent = 0;
  let failed = 0;

  for (const row of (rows ?? []) as OutboxRow[]) {
    const attempts = (row.attempts ?? 0) + 1;
    await supabase
      .from("message_outbox")
      .update({ status: "sending", attempts, updated_at: now })
      .eq("id", row.id);

    const result = await deliverOutboxRow(row);
    if (result.ok) {
      await markOutboxRowSent(row.id, row.message_id, result.messageId);
      sent += 1;
    } else {
      await markOutboxRowFailed(
        row.id,
        row.message_id,
        result.error,
        attempts,
        row.max_attempts ?? 5,
      );
      failed += 1;
    }
  }

  revalidatePath("/channels");
  revalidatePath("/conversations");
  return { ok: true, sent, failed };
}

export async function countFailedOutbox(): Promise<number> {
  const org = await getCurrentOrg();
  if (!org) return 0;
  const supabase = await createClient();
  const { count } = await supabase
    .from("message_outbox")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org.organizationId)
    .in("status", ["failed", "pending"]);
  return count ?? 0;
}

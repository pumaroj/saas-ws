"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import {
  isDeliverableChannel,
  providerForChannel,
} from "@/lib/conversations/channel-utils";
import { deliverText } from "@/lib/conversations/deliver";
import {
  markOutboxRowFailed,
  markOutboxRowSent,
  upsertOutboxRow,
} from "@/lib/conversations/outbox";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type CsatSettings = {
  enabled: boolean;
  messageTemplate: string;
  thankYouMessage: string;
};

const DEFAULT_MESSAGE =
  "¿Cómo calificarías la atención? Responde con un número del 1 (malo) al 5 (excelente).";
const DEFAULT_THANKS = "¡Gracias por tu valoración!";

export async function getCsatSettings(): Promise<CsatSettings> {
  const org = await getCurrentOrg();
  if (!org) {
    return {
      enabled: false,
      messageTemplate: DEFAULT_MESSAGE,
      thankYouMessage: DEFAULT_THANKS,
    };
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("csat_settings")
    .select("enabled, message_template, thank_you_message")
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  return {
    enabled: Boolean(data?.enabled),
    messageTemplate: data?.message_template ?? DEFAULT_MESSAGE,
    thankYouMessage: data?.thank_you_message ?? DEFAULT_THANKS,
  };
}

export async function updateCsatSettingsAction(
  formData: FormData,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const enabled = formData.get("csat_enabled") === "on";
  const messageTemplate =
    String(formData.get("csat_message") ?? "").trim() || DEFAULT_MESSAGE;
  const thankYouMessage =
    String(formData.get("csat_thanks") ?? "").trim() || DEFAULT_THANKS;

  if (messageTemplate.length > 1000) {
    return { ok: false, error: "Mensaje CSAT demasiado largo." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("csat_settings").upsert(
    {
      organization_id: org.organizationId,
      enabled,
      message_template: messageTemplate,
      thank_you_message: thankYouMessage,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/organization");
  return { ok: true };
}

/**
 * After resolve: if CSAT enabled and within 24h window, send survey text
 * and mark conversation.csat_pending.
 */
export async function maybeSendCsatSurvey(
  organizationId: string,
  conversationId: string,
): Promise<void> {
  const supabase = await createClient();

  const { data: settings } = await supabase
    .from("csat_settings")
    .select("enabled, message_template")
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (!settings?.enabled) return;

  const text = (settings.message_template ?? DEFAULT_MESSAGE).trim();
  if (!text) return;

  const { data: lastIn } = await supabase
    .from("messages")
    .select("created_at")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .eq("direction", "inbound")
    .eq("is_internal", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!lastIn?.created_at) return;
  const hours =
    (Date.now() - new Date(lastIn.created_at).getTime()) / (1000 * 60 * 60);
  if (hours > 24) return;

  const { data: conversation } = await supabase
    .from("conversations")
    .select(
      `
      id,
      channel_id,
      contacts ( phone_e164 ),
      channels ( id, type, phone_number_id )
    `,
    )
    .eq("id", conversationId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (!conversation) return;

  const contactRaw = conversation.contacts as
    | { phone_e164: string }
    | { phone_e164: string }[]
    | null;
  const contact = Array.isArray(contactRaw) ? contactRaw[0] : contactRaw;
  const channelRaw = conversation.channels as
    | { id: string; type: string; phone_number_id: string | null }
    | { id: string; type: string; phone_number_id: string | null }[]
    | null;
  const channel = Array.isArray(channelRaw) ? channelRaw[0] : channelRaw;

  const needsProvider =
    isDeliverableChannel(channel?.type) && Boolean(contact?.phone_e164);

  const now = new Date().toISOString();
  const { data: insertedMsg, error: msgError } = await supabase
    .from("messages")
    .insert({
      organization_id: organizationId,
      conversation_id: conversationId,
      direction: "outbound",
      type: "text",
      body: text,
      status: needsProvider ? "pending" : "sent",
      visibility: "public",
      is_internal: false,
    })
    .select("id")
    .single();

  if (msgError || !insertedMsg) return;

  let sentOk = !needsProvider;
  if (needsProvider && channel && contact?.phone_e164) {
    const provider = providerForChannel(channel.type);
    const idempotencyKey = `out:csat:${conversationId}:${insertedMsg.id}`;
    const box = await upsertOutboxRow({
      organizationId,
      channelId: channel.id,
      conversationId,
      messageId: insertedMsg.id,
      idempotencyKey,
      provider,
      kind: "text",
      payload: { body: text, phone_e164: contact.phone_e164 },
    });

    if ("error" in box) {
      await supabase
        .from("messages")
        .update({ status: "failed" })
        .eq("id", insertedMsg.id);
      return;
    }

    if (box.alreadySent) {
      sentOk = true;
    } else {
      try {
        const delivered = await deliverText({
          channel,
          phoneE164: contact.phone_e164,
          text,
        });
        if (!delivered.ok) {
          await markOutboxRowFailed(box.id, insertedMsg.id, delivered.error, 1, 5);
          return;
        }
        await markOutboxRowSent(box.id, insertedMsg.id, delivered.messageId);
        await supabase
          .from("messages")
          .update({
            status: "sent",
            ...(delivered.messageId
              ? { wa_message_id: delivered.messageId }
              : {}),
          })
          .eq("id", insertedMsg.id);
        sentOk = true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error CSAT";
        await markOutboxRowFailed(box.id, insertedMsg.id, msg, 1, 5);
        return;
      }
    }
  }

  if (!sentOk) return;

  await supabase
    .from("conversations")
    .update({
      csat_pending: true,
      last_message_at: now,
      last_message_preview: text.slice(0, 180),
      updated_at: now,
    })
    .eq("id", conversationId)
    .eq("organization_id", organizationId);
}

export async function getConversationCsatRating(
  conversationId: string,
): Promise<number | null> {
  const org = await getCurrentOrg();
  if (!org) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("csat_responses")
    .select("rating")
    .eq("organization_id", org.organizationId)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data?.rating ?? null;
}

export async function listCsatRatingsByConversation(
  conversationIds: string[],
): Promise<Record<string, number>> {
  const org = await getCurrentOrg();
  if (!org || conversationIds.length === 0) return {};

  const supabase = await createClient();
  const { data } = await supabase
    .from("csat_responses")
    .select("conversation_id, rating, created_at")
    .eq("organization_id", org.organizationId)
    .in("conversation_id", conversationIds)
    .order("created_at", { ascending: false });

  const out: Record<string, number> = {};
  for (const row of data ?? []) {
    if (out[row.conversation_id] == null) {
      out[row.conversation_id] = row.rating;
    }
  }
  return out;
}

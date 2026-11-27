"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import {
  isDeliverableChannel,
  providerForChannel,
} from "@/lib/conversations/channel-utils";
import { deliverTemplate } from "@/lib/conversations/deliver";
import {
  markOutboxRowFailed,
  markOutboxRowSent,
  upsertOutboxRow,
} from "@/lib/conversations/outbox";
import { fillTemplateBody } from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";

export type ActionResult =
  | { ok: true; id?: string; sent?: number; failed?: number; skipped?: number }
  | { ok: false; error: string };

export type CampaignRow = {
  id: string;
  name: string;
  status: string;
  templateId: string | null;
  templateName: string | null;
  channelId: string | null;
  totalCount: number;
  sentCount: number;
  failedCount: number;
  skippedCount: number;
  createdAt: string;
  completedAt: string | null;
};

export type CampaignContactOption = {
  id: string;
  displayName: string | null;
  phoneE164: string;
};

const MAX_RECIPIENTS = 100;

function revalidateCampaigns() {
  revalidatePath("/campaigns");
  revalidatePath("/conversations");
}

export async function listCampaigns(): Promise<CampaignRow[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campaigns")
    .select(
      `
      id, name, status, template_id, channel_id,
      total_count, sent_count, failed_count, skipped_count,
      created_at, completed_at,
      message_templates ( name )
    `,
    )
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error || !data) return [];

  return data.map((row) => {
    const tplRaw = row.message_templates as
      | { name: string }
      | { name: string }[]
      | null;
    const tpl = Array.isArray(tplRaw) ? tplRaw[0] : tplRaw;
    return {
      id: row.id,
      name: row.name,
      status: row.status,
      templateId: row.template_id,
      templateName: tpl?.name ?? null,
      channelId: row.channel_id,
      totalCount: row.total_count ?? 0,
      sentCount: row.sent_count ?? 0,
      failedCount: row.failed_count ?? 0,
      skippedCount: row.skipped_count ?? 0,
      createdAt: row.created_at,
      completedAt: row.completed_at,
    };
  });
}

export async function listCampaignContacts(): Promise<CampaignContactOption[]> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, display_name, phone_e164")
    .eq("organization_id", org.organizationId)
    .order("display_name", { ascending: true, nullsFirst: false })
    .limit(500);
  return (data ?? []).map((c) => ({
    id: c.id,
    displayName: c.display_name,
    phoneE164: c.phone_e164,
  }));
}

export async function listCampaignChannels(): Promise<
  { id: string; name: string; type: string }[]
> {
  const org = await getCurrentOrg();
  if (!org) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("channels")
    .select("id, name, type, status, phone_number_id")
    .eq("organization_id", org.organizationId)
    .order("updated_at", { ascending: false });
  return (data ?? [])
    .filter((c) => isDeliverableChannel(c.type))
    .map((c) => ({
      id: c.id,
      name: c.name || c.type,
      type: c.type,
    }));
}

async function ensureConversation(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  channelId: string,
  contactId: string,
): Promise<string | null> {
  const { data: existing } = await supabase
    .from("conversations")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("contact_id", contactId)
    .in("status", ["open", "pending", "resolved"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    await supabase
      .from("conversations")
      .update({
        channel_id: channelId,
        status: "open",
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
    return existing.id;
  }

  const { data: created, error } = await supabase
    .from("conversations")
    .insert({
      organization_id: organizationId,
      channel_id: channelId,
      contact_id: contactId,
      status: "open",
      unread_count: 0,
    })
    .select("id")
    .single();

  if (error || !created) return null;
  return created.id;
}

/**
 * Create + immediately send a template campaign (sync, capped recipients).
 */
export async function createAndSendCampaignAction(input: {
  name: string;
  templateId: string;
  channelId: string;
  contactIds: string[];
  bodyParams: string[];
  audienceAll: boolean;
}): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin" && org.role !== "agent") {
    return { ok: false, error: "Sin permiso." };
  }

  const name = input.name.trim();
  if (name.length < 2) return { ok: false, error: "Nombre corto." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: template } = await supabase
    .from("message_templates")
    .select("id, name, language, body, status")
    .eq("id", input.templateId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!template) return { ok: false, error: "Plantilla no encontrada." };
  if (template.status !== "approved") {
    return { ok: false, error: "Solo plantillas approved." };
  }

  const { data: channel } = await supabase
    .from("channels")
    .select("id, type, phone_number_id")
    .eq("id", input.channelId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!channel || !isDeliverableChannel(channel.type)) {
    return { ok: false, error: "Canal no válido." };
  }

  let contactIds = [...new Set(input.contactIds.filter(Boolean))];
  if (input.audienceAll) {
    const { data: all } = await supabase
      .from("contacts")
      .select("id")
      .eq("organization_id", org.organizationId)
      .order("created_at", { ascending: false })
      .limit(MAX_RECIPIENTS);
    contactIds = (all ?? []).map((c) => c.id);
  }

  if (contactIds.length === 0) {
    return { ok: false, error: "Selecciona al menos un contacto." };
  }
  if (contactIds.length > MAX_RECIPIENTS) {
    contactIds = contactIds.slice(0, MAX_RECIPIENTS);
  }

  const { data: contacts } = await supabase
    .from("contacts")
    .select("id, phone_e164")
    .eq("organization_id", org.organizationId)
    .in("id", contactIds);

  if (!contacts?.length) {
    return { ok: false, error: "Contactos no encontrados." };
  }

  const params = input.bodyParams.map((p) => p.trim());
  const previewText = fillTemplateBody(template.body, params);
  const now = new Date().toISOString();

  const { data: campaign, error: campErr } = await supabase
    .from("campaigns")
    .insert({
      organization_id: org.organizationId,
      channel_id: channel.id,
      template_id: template.id,
      name,
      status: "sending",
      body_params: params,
      audience: input.audienceAll ? "all" : "selected",
      total_count: contacts.length,
      created_by: user?.id ?? null,
      started_at: now,
      updated_at: now,
    })
    .select("id")
    .single();

  if (campErr || !campaign) {
    return { ok: false, error: campErr?.message ?? "No se pudo crear." };
  }

  const recipientRows = contacts.map((c) => ({
    campaign_id: campaign.id,
    organization_id: org.organizationId,
    contact_id: c.id,
    status: "pending",
  }));

  const { error: recErr } = await supabase
    .from("campaign_recipients")
    .insert(recipientRows);
  if (recErr) {
    await supabase
      .from("campaigns")
      .update({ status: "failed", updated_at: now })
      .eq("id", campaign.id);
    return { ok: false, error: recErr.message };
  }

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  const provider = providerForChannel(channel.type);

  for (const contact of contacts) {
    if (!contact.phone_e164) {
      skipped += 1;
      await supabase
        .from("campaign_recipients")
        .update({
          status: "skipped",
          error_message: "Sin teléfono",
        })
        .eq("campaign_id", campaign.id)
        .eq("contact_id", contact.id);
      continue;
    }

    const conversationId = await ensureConversation(
      supabase,
      org.organizationId,
      channel.id,
      contact.id,
    );

    if (!conversationId) {
      failed += 1;
      await supabase
        .from("campaign_recipients")
        .update({
          status: "failed",
          error_message: "No se pudo abrir conversación",
        })
        .eq("campaign_id", campaign.id)
        .eq("contact_id", contact.id);
      continue;
    }

    const { data: insertedMsg, error: msgError } = await supabase
      .from("messages")
      .insert({
        organization_id: org.organizationId,
        conversation_id: conversationId,
        direction: "outbound",
        type: "template",
        body: previewText,
        status: "pending",
        visibility: "public",
        is_internal: false,
      })
      .select("id")
      .single();

    if (msgError || !insertedMsg) {
      failed += 1;
      await supabase
        .from("campaign_recipients")
        .update({
          status: "failed",
          conversation_id: conversationId,
          error_message: msgError?.message ?? "Mensaje no guardado",
        })
        .eq("campaign_id", campaign.id)
        .eq("contact_id", contact.id);
      continue;
    }

    const idempotencyKey = `camp:${campaign.id}:${contact.id}:${insertedMsg.id}`;
    const box = await upsertOutboxRow({
      organizationId: org.organizationId,
      channelId: channel.id,
      conversationId,
      messageId: insertedMsg.id,
      idempotencyKey,
      provider,
      kind: "template",
      payload: {
        body: previewText,
        phone_e164: contact.phone_e164,
        template_id: template.id,
        template_name: template.name,
        template_language: template.language,
        body_params: params,
        campaign_id: campaign.id,
      },
    });

    if ("error" in box) {
      failed += 1;
      await supabase
        .from("messages")
        .update({ status: "failed" })
        .eq("id", insertedMsg.id);
      await supabase
        .from("campaign_recipients")
        .update({
          status: "failed",
          conversation_id: conversationId,
          message_id: insertedMsg.id,
          error_message: box.error,
        })
        .eq("campaign_id", campaign.id)
        .eq("contact_id", contact.id);
      continue;
    }

    try {
      if (!box.alreadySent) {
        const delivered = await deliverTemplate({
          channel,
          phoneE164: contact.phone_e164,
          name: template.name,
          language: template.language,
          bodyPreview: previewText,
          bodyParams: params.length ? params : undefined,
        });

        if (!delivered.ok) {
          await markOutboxRowFailed(box.id, insertedMsg.id, delivered.error, 1, 5);
          failed += 1;
          await supabase
            .from("campaign_recipients")
            .update({
              status: "failed",
              conversation_id: conversationId,
              message_id: insertedMsg.id,
              error_message: delivered.error,
            })
            .eq("campaign_id", campaign.id)
            .eq("contact_id", contact.id);
          continue;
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
      } else {
        await supabase
          .from("messages")
          .update({ status: "sent" })
          .eq("id", insertedMsg.id);
      }

      const ts = new Date().toISOString();
      await supabase
        .from("conversations")
        .update({
          last_message_at: ts,
          last_message_preview: `[campaña] ${previewText.slice(0, 140)}`,
          unread_count: 0,
          status: "open",
          updated_at: ts,
        })
        .eq("id", conversationId);

      await supabase
        .from("campaign_recipients")
        .update({
          status: "sent",
          conversation_id: conversationId,
          message_id: insertedMsg.id,
          sent_at: ts,
        })
        .eq("campaign_id", campaign.id)
        .eq("contact_id", contact.id);

      sent += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error enviando";
      await markOutboxRowFailed(box.id, insertedMsg.id, msg, 1, 5);
      failed += 1;
      await supabase
        .from("campaign_recipients")
        .update({
          status: "failed",
          conversation_id: conversationId,
          message_id: insertedMsg.id,
          error_message: msg,
        })
        .eq("campaign_id", campaign.id)
        .eq("contact_id", contact.id);
    }
  }

  const doneAt = new Date().toISOString();
  await supabase
    .from("campaigns")
    .update({
      status: failed && !sent ? "failed" : "completed",
      sent_count: sent,
      failed_count: failed,
      skipped_count: skipped,
      completed_at: doneAt,
      updated_at: doneAt,
    })
    .eq("id", campaign.id);

  revalidateCampaigns();
  return { ok: true, id: campaign.id, sent, failed, skipped };
}

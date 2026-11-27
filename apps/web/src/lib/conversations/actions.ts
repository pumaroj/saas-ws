"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import { triggerAutomations } from "@/lib/automations/actions";
import {
  isDeliverableChannel,
  providerForChannel,
} from "@/lib/conversations/channel-utils";
import {
  deliverMedia,
  deliverTemplate,
  deliverText,
} from "@/lib/conversations/deliver";
import {
  markOutboxRowFailed,
  markOutboxRowSent,
  upsertOutboxRow,
} from "@/lib/conversations/outbox";
import { fillTemplateBody } from "@nucleoflow/shared";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";

export type ActionResult = { ok: true } | { ok: false; error: string };

function revalidateInbox() {
  revalidatePath("/conversations");
}

/** Demo seed so the inbox works before Meta is connected. */
export async function seedDemoConversationAction(): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión." };

  const phone = "+34600000001";
  const { data: contact, error: contactError } = await supabase
    .from("contacts")
    .upsert(
      {
        organization_id: org.organizationId,
        phone_e164: phone,
        display_name: "Cliente demo",
      },
      { onConflict: "organization_id,phone_e164" },
    )
    .select("id")
    .single();

  if (contactError || !contact) {
    return { ok: false, error: contactError?.message ?? "No se pudo crear el contacto." };
  }

  const preview = "Hola, ¿tienen disponibilidad esta semana?";
  const now = new Date().toISOString();

  const { data: conversation, error: convError } = await supabase
    .from("conversations")
    .insert({
      organization_id: org.organizationId,
      contact_id: contact.id,
      status: "open",
      assignee_id: user.id,
      unread_count: 1,
      last_message_at: now,
      last_message_preview: preview,
    })
    .select("id")
    .single();

  if (convError || !conversation) {
    return { ok: false, error: convError?.message ?? "No se pudo crear la conversación." };
  }

  const { error: msgError } = await supabase.from("messages").insert({
    organization_id: org.organizationId,
    conversation_id: conversation.id,
    direction: "inbound",
    type: "text",
    body: preview,
    status: "delivered",
    visibility: "public",
    is_internal: false,
  });

  if (msgError) {
    return { ok: false, error: msgError.message };
  }

  await triggerAutomations({
    organizationId: org.organizationId,
    conversationId: conversation.id,
    event: "conversation.created",
    status: "open",
  });
  await triggerAutomations({
    organizationId: org.organizationId,
    conversationId: conversation.id,
    event: "message.inbound",
    messageBody: preview,
    status: "open",
  });

  revalidateInbox();
  return { ok: true };
}

async function hoursSinceLastInbound(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  conversationId: string,
): Promise<number | null> {
  const { data } = await supabase
    .from("messages")
    .select("created_at")
    .eq("organization_id", organizationId)
    .eq("conversation_id", conversationId)
    .eq("direction", "inbound")
    .eq("is_internal", false)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.created_at) return null;
  return (Date.now() - new Date(data.created_at).getTime()) / (1000 * 60 * 60);
}

export async function sendOutboundMessageAction(
  conversationId: string,
  body: string,
  options?: { internal?: boolean },
): Promise<ActionResult> {
  const text = body.trim();
  if (!text) return { ok: false, error: "Mensaje vacío." };

  const internal = Boolean(options?.internal);
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();

  if (!internal) {
    const hours = await hoursSinceLastInbound(
      supabase,
      org.organizationId,
      conversationId,
    );
    // No inbound yet, or >24h → must use template
    if (hours === null || hours > 24) {
      return {
        ok: false,
        error:
          "Fuera de ventana 24h (o sin mensaje del cliente). Usa una plantilla aprobada.",
      };
    }
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select(
      `
      id,
      organization_id,
      channel_id,
      contacts ( phone_e164 ),
      channels ( id, type, phone_number_id )
    `,
    )
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!conversation) {
    return { ok: false, error: "Conversación no encontrada." };
  }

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

  const now = new Date().toISOString();
  const needsProvider =
    !internal &&
    isDeliverableChannel(channel?.type) &&
    Boolean(contact?.phone_e164);

  const { data: insertedMsg, error: msgError } = await supabase
    .from("messages")
    .insert({
      organization_id: org.organizationId,
      conversation_id: conversationId,
      direction: "outbound",
      type: "text",
      body: text,
      status: needsProvider ? "pending" : "sent",
      visibility: internal ? "private" : "public",
      is_internal: internal,
    })
    .select("id")
    .single();

  if (msgError || !insertedMsg) {
    return { ok: false, error: msgError?.message ?? "No se pudo guardar el mensaje." };
  }

  let waMessageId: string | null = null;
  let deliveryStatus = needsProvider ? "pending" : "sent";

  if (needsProvider && channel && contact?.phone_e164) {
    const provider = providerForChannel(channel.type);
    const idempotencyKey = `out:text:${conversationId}:${insertedMsg.id}`;
    const box = await upsertOutboxRow({
      organizationId: org.organizationId,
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
      return { ok: false, error: box.error };
    }

    if (box.alreadySent) {
      deliveryStatus = "sent";
    } else {
      try {
        const sent = await deliverText({
          channel,
          phoneE164: contact.phone_e164,
          text,
        });

        if (!sent.ok) {
          await markOutboxRowFailed(box.id, insertedMsg.id, sent.error, 1, 5);
          return { ok: false, error: sent.error };
        }

        waMessageId = sent.messageId;
        deliveryStatus = "sent";
        await markOutboxRowSent(box.id, insertedMsg.id, waMessageId);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Error enviando";
        await markOutboxRowFailed(box.id, insertedMsg.id, msg, 1, 5);
        return { ok: false, error: msg };
      }
    }

    if (deliveryStatus === "sent") {
      await supabase
        .from("messages")
        .update({
          status: "sent",
          ...(waMessageId ? { wa_message_id: waMessageId } : {}),
        })
        .eq("id", insertedMsg.id);
    }
  }

  const preview = internal ? `[nota] ${text.slice(0, 160)}` : text.slice(0, 180);

  await supabase
    .from("conversations")
    .update({
      last_message_at: now,
      last_message_preview: preview,
      unread_count: 0,
      updated_at: now,
    })
    .eq("id", conversationId);

  revalidateInbox();
  return { ok: true };
}

/** Send an approved template (allowed outside the 24h customer-care window). */
export async function sendTemplateMessageAction(
  conversationId: string,
  templateId: string,
  bodyParams?: string[],
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();

  const { data: template } = await supabase
    .from("message_templates")
    .select("id, name, language, body, status")
    .eq("id", templateId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!template) {
    return { ok: false, error: "Plantilla no encontrada." };
  }
  if (template.status !== "approved") {
    return { ok: false, error: "Solo plantillas con status approved." };
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select(
      `
      id,
      organization_id,
      channel_id,
      contacts ( phone_e164 ),
      channels ( id, type, phone_number_id )
    `,
    )
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!conversation) {
    return { ok: false, error: "Conversación no encontrada." };
  }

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

  const params = bodyParams?.map((p) => p.trim()) ?? [];
  const text = fillTemplateBody(template.body, params);
  const needsProvider =
    isDeliverableChannel(channel?.type) && Boolean(contact?.phone_e164);

  const now = new Date().toISOString();
  const preview = `[tpl:${template.name}] ${text.slice(0, 140)}`;
  const { data: insertedMsg, error: msgError } = await supabase
    .from("messages")
    .insert({
      organization_id: org.organizationId,
      conversation_id: conversationId,
      direction: "outbound",
      type: "template",
      body: text,
      status: needsProvider ? "pending" : "sent",
      visibility: "public",
      is_internal: false,
    })
    .select("id")
    .single();

  if (msgError || !insertedMsg) {
    return { ok: false, error: msgError?.message ?? "No se pudo guardar." };
  }

  if (needsProvider && channel && contact?.phone_e164) {
    const provider = providerForChannel(channel.type);
    const idempotencyKey = `out:tpl:${conversationId}:${insertedMsg.id}`;
    const box = await upsertOutboxRow({
      organizationId: org.organizationId,
      channelId: channel.id,
      conversationId,
      messageId: insertedMsg.id,
      idempotencyKey,
      provider,
      kind: "template",
      payload: {
        body: text,
        phone_e164: contact.phone_e164,
        template_id: template.id,
        template_name: template.name,
        template_language: template.language,
        body_params: params,
      },
    });

    if ("error" in box) {
      await supabase
        .from("messages")
        .update({ status: "failed" })
        .eq("id", insertedMsg.id);
      return { ok: false, error: box.error };
    }

    if (!box.alreadySent) {
      try {
        const sent = await deliverTemplate({
          channel,
          phoneE164: contact.phone_e164,
          name: template.name,
          language: template.language,
          bodyPreview: text,
          bodyParams: params.length ? params : undefined,
        });

        if (!sent.ok) {
          await markOutboxRowFailed(box.id, insertedMsg.id, sent.error, 1, 5);
          return { ok: false, error: sent.error };
        }

        await markOutboxRowSent(box.id, insertedMsg.id, sent.messageId);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Error enviando plantilla";
        await markOutboxRowFailed(box.id, insertedMsg.id, msg, 1, 5);
        return { ok: false, error: msg };
      }
    }
  }

  await supabase
    .from("conversations")
    .update({
      last_message_at: now,
      last_message_preview: preview,
      unread_count: 0,
      updated_at: now,
      status: "open",
    })
    .eq("id", conversationId);

  revalidateInbox();
  return { ok: true };
}

const ALLOWED_MEDIA = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "audio/mpeg",
  "audio/ogg",
  "video/mp4",
]);

/** Upload media to Storage, attach to message; best-effort Evolution sendMedia. */
export async function sendOutboundMediaAction(
  conversationId: string,
  formData: FormData,
): Promise<ActionResult> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Archivo vacío." };
  }
  if (file.size > 10 * 1024 * 1024) {
    return { ok: false, error: "Máximo 10 MB." };
  }
  if (!ALLOWED_MEDIA.has(file.type)) {
    return { ok: false, error: "Tipo de archivo no permitido." };
  }

  const caption = String(formData.get("caption") ?? "").trim();
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión." };

  const hours = await hoursSinceLastInbound(
    supabase,
    org.organizationId,
    conversationId,
  );
  if (hours === null || hours > 24) {
    return {
      ok: false,
      error:
        "Fuera de ventana 24h. Envía una plantilla aprobada (media no permitida).",
    };
  }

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
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!conversation) {
    return { ok: false, error: "Conversación no encontrada." };
  }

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

  const admin = createAdminClient();
  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const storagePath = `${org.organizationId}/${conversationId}/${randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await admin.storage
    .from("message-media")
    .upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return {
      ok: false,
      error:
        uploadError.message.includes("Bucket not found")
          ? "Falta bucket Storage `message-media`. Ejecuta 0008_message_attachments.sql"
          : uploadError.message,
    };
  }

  const { data: signed } = await admin.storage
    .from("message-media")
    .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

  const now = new Date().toISOString();
  const mediaType = file.type.startsWith("image/")
    ? "image"
    : file.type.startsWith("audio/")
      ? "audio"
      : file.type.startsWith("video/")
        ? "video"
        : "document";

  const body =
    caption ||
    (mediaType === "image" ? "[imagen]" : `[archivo] ${file.name}`);

  const needsProvider =
    isDeliverableChannel(channel?.type) &&
    Boolean(contact?.phone_e164) &&
    Boolean(signed?.signedUrl);

  const { data: message, error: msgError } = await admin
    .from("messages")
    .insert({
      organization_id: org.organizationId,
      conversation_id: conversationId,
      direction: "outbound",
      type: mediaType,
      body,
      status: needsProvider ? "pending" : "sent",
      visibility: "public",
      is_internal: false,
    })
    .select("id")
    .single();

  if (msgError || !message) {
    return { ok: false, error: msgError?.message ?? "No se pudo guardar el mensaje." };
  }

  const { error: attError } = await admin.from("message_attachments").insert({
    organization_id: org.organizationId,
    message_id: message.id,
    storage_path: storagePath,
    file_name: file.name,
    mime_type: file.type,
    size_bytes: file.size,
  });

  if (attError) {
    return { ok: false, error: attError.message };
  }

  let deliveryStatus: "sent" | "failed" | "pending" = needsProvider
    ? "pending"
    : "sent";

  if (needsProvider && channel && contact?.phone_e164 && signed?.signedUrl) {
    const idempotencyKey = `out:media:${conversationId}:${message.id}`;
    const box = await upsertOutboxRow({
      organizationId: org.organizationId,
      channelId: channel.id,
      conversationId,
      messageId: message.id,
      idempotencyKey,
      provider: providerForChannel(channel.type),
      kind: "media",
      payload: {
        phone_e164: contact.phone_e164,
        media_url: signed.signedUrl,
        mime_type: file.type,
        file_name: file.name,
        caption,
        storage_path: storagePath,
      },
    });

    if ("error" in box) {
      await admin.from("messages").update({ status: "failed" }).eq("id", message.id);
      return { ok: false, error: box.error };
    }

    if (box.alreadySent) {
      deliveryStatus = "sent";
    } else {
      const sent = await deliverMedia({
        channel,
        phoneE164: contact.phone_e164,
        mediaUrl: signed.signedUrl,
        mimeType: file.type,
        fileName: file.name,
        caption: caption || undefined,
      });
      if (!sent.ok) {
        await markOutboxRowFailed(box.id, message.id, sent.error, 1, 5);
        deliveryStatus = "failed";
      } else {
        await markOutboxRowSent(box.id, message.id, sent.messageId);
        deliveryStatus = "sent";
      }
    }
  }

  await admin
    .from("conversations")
    .update({
      last_message_at: now,
      last_message_preview: body.slice(0, 180),
      unread_count: 0,
      updated_at: now,
    })
    .eq("id", conversationId);

  revalidateInbox();
  if (deliveryStatus === "failed") {
    return {
      ok: false,
      error:
        "Archivo guardado; Evolution falló. Reintenta desde Canales → Outbox.",
    };
  }
  return { ok: true };
}

export async function updateConversationStatusAction(
  conversationId: string,
  status: "open" | "pending" | "resolved",
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const patch: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  // Reopen / pending clears waiting CSAT reply
  if (status !== "resolved") {
    patch.csat_pending = false;
  }

  const { error } = await supabase
    .from("conversations")
    .update(patch)
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };

  await triggerAutomations({
    organizationId: org.organizationId,
    conversationId,
    event: "conversation.status_changed",
    status,
  });

  if (status === "resolved") {
    try {
      const { maybeSendCsatSurvey } = await import("@/lib/csat/actions");
      await maybeSendCsatSurvey(org.organizationId, conversationId);
    } catch {
      // CSAT optional — resolve already succeeded
    }
  }

  revalidateInbox();
  return { ok: true };
}

export async function assignConversationAction(
  conversationId: string,
  mode: "me" | "unassign" | "round_robin",
): Promise<ActionResult> {
  if (mode === "round_robin") {
    const { assignRoundRobinAction } = await import("@/lib/assignment/actions");
    return assignRoundRobinAction(conversationId);
  }

  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión." };

  const { error } = await supabase
    .from("conversations")
    .update({
      assignee_id: mode === "me" ? user.id : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversationId)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidateInbox();
  return { ok: true };
}

export async function updateContactNameAction(
  contactId: string,
  displayName: string,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };

  const name = displayName.trim();
  const supabase = await createClient();
  const { error } = await supabase
    .from("contacts")
    .update({
      display_name: name || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", contactId)
    .eq("organization_id", org.organizationId);

  if (error) return { ok: false, error: error.message };
  revalidateInbox();
  return { ok: true };
}

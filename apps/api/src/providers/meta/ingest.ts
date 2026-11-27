import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  channelCredentials,
  channels,
  contacts,
  conversations,
  createDb,
  markWebhookFailed,
  markWebhookProcessed,
  messageAttachments,
  messages,
  maybeAutoAssignOnCreate,
  openSecret,
  resolveCsatInboundConversation,
  runAutomations,
  webhookEvents,
} from "@nucleoflow/database";
import {
  extractMetaPhoneNumberId,
  metaDownloadMedia,
  parseMetaInbound,
  parseMetaStatuses,
  type NormalizedInboundMessage,
} from "@nucleoflow/shared";
import { createApiSupabaseAdmin } from "../../lib/supabase-admin.js";

export async function ingestMetaWebhook(opts: {
  databaseUrl: string;
  payload: unknown;
  webhookEventId?: string;
}): Promise<{
  accepted: boolean;
  ingested: number;
  statuses: number;
  reason?: string;
}> {
  const db = createDb(opts.databaseUrl);
  const phoneNumberId = extractMetaPhoneNumberId(opts.payload);

  if (!phoneNumberId) {
    if (opts.webhookEventId) {
      await markWebhookProcessed(db, opts.webhookEventId);
    }
    return {
      accepted: true,
      ingested: 0,
      statuses: 0,
      reason: "no_phone_number_id",
    };
  }

  // Prefer active Cloud channel; phone_number_id should be unique in practice.
  const [channel] = await db
    .select()
    .from(channels)
    .where(
      and(
        eq(channels.phoneNumberId, phoneNumberId),
        eq(channels.type, "whatsapp_cloud"),
      ),
    )
    .orderBy(desc(channels.updatedAt))
    .limit(1);

  if (!channel) {
    if (opts.webhookEventId) {
      await markWebhookFailed(
        db,
        opts.webhookEventId,
        `No channel for phone_number_id ${phoneNumberId}`,
        1,
      );
    }
    return {
      accepted: false,
      ingested: 0,
      statuses: 0,
      reason: "channel_not_found",
    };
  }

  if (channel.type !== "whatsapp_cloud") {
    return {
      accepted: false,
      ingested: 0,
      statuses: 0,
      reason: "not_cloud_channel",
    };
  }

  // Attach org/channel onto webhook row when we have the id
  if (opts.webhookEventId) {
    await db
      .update(webhookEvents)
      .set({
        organizationId: channel.organizationId,
        channelId: channel.id,
      })
      .where(eq(webhookEvents.id, opts.webhookEventId));
  }

  const inbound = parseMetaInbound(opts.payload);
  let ingested = 0;
  let statusCount = 0;

  try {
    for (const msg of inbound) {
      const created = await upsertInboundMessage(
        db,
        channel.organizationId,
        channel.id,
        msg,
      );
      if (created) ingested += 1;
    }

    for (const st of parseMetaStatuses(opts.payload)) {
      const updated = await db
        .update(messages)
        .set({ status: st.status })
        .where(eq(messages.waMessageId, st.waMessageId))
        .returning({ id: messages.id });
      if (updated.length) statusCount += 1;
    }

    if (opts.webhookEventId) {
      await markWebhookProcessed(db, opts.webhookEventId);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "meta_ingest_failed";
    if (opts.webhookEventId) {
      await markWebhookFailed(db, opts.webhookEventId, message, 1);
    }
    throw err;
  }

  if (ingested > 0 || statusCount > 0) {
    const { notifyInboxChanged } = await import("../../lib/notify-inbox.js");
    void notifyInboxChanged(channel.organizationId);
  }

  return { accepted: true, ingested, statuses: statusCount };
}

async function upsertInboundMessage(
  db: ReturnType<typeof createDb>,
  organizationId: string,
  channelId: string,
  msg: NormalizedInboundMessage,
): Promise<boolean> {
  if (msg.externalMessageId) {
    const existing = await db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.waMessageId, msg.externalMessageId))
      .limit(1);
    if (existing.length) return false;
  }

  const [contactRow] = await db
    .insert(contacts)
    .values({
      organizationId,
      phoneE164: msg.phoneE164,
      displayName: msg.displayName,
    })
    .onConflictDoUpdate({
      target: [contacts.organizationId, contacts.phoneE164],
      set: {
        displayName: msg.displayName ?? undefined,
        updatedAt: new Date(),
      },
    })
    .returning();

  const contactId = contactRow.id;
  const now = new Date();

  const csat = await resolveCsatInboundConversation(db, {
    organizationId,
    contactId,
    channelId,
    body: msg.body,
    externalMessageId: msg.externalMessageId,
  });
  if (csat.handled && csat.conversationId) {
    try {
      await runAutomations(db, {
        organizationId,
        conversationId: csat.conversationId,
        event: "message.inbound",
        status: "resolved",
        messageBody: msg.body,
      });
    } catch {
      // optional
    }
    return true;
  }

  let [conversation] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.organizationId, organizationId),
        eq(conversations.contactId, contactId),
        eq(conversations.status, "open"),
      ),
    )
    .limit(1);

  let created = false;
  if (!conversation) {
    [conversation] = await db
      .insert(conversations)
      .values({
        organizationId,
        channelId,
        contactId,
        status: "open",
        unreadCount: 1,
        lastMessageAt: now,
        lastMessagePreview: msg.body.slice(0, 180),
      })
      .returning();
    created = true;
  } else {
    await db
      .update(conversations)
      .set({
        channelId,
        unreadCount: (conversation.unreadCount ?? 0) + 1,
        lastMessageAt: now,
        lastMessagePreview: msg.body.slice(0, 180),
        updatedAt: now,
      })
      .where(eq(conversations.id, conversation.id));
  }

  const messageType = msg.messageType ?? "text";
  let insertedId: string | null = null;
  try {
    const [row] = await db
      .insert(messages)
      .values({
        organizationId,
        conversationId: conversation.id,
        direction: "inbound",
        type: messageType === "other" ? "text" : messageType,
        body: msg.body,
        waMessageId: msg.externalMessageId,
        status: "delivered",
      })
      .returning({ id: messages.id });
    insertedId = row?.id ?? null;
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    if (text.toLowerCase().includes("unique") || text.includes("23505")) {
      return false;
    }
    throw err;
  }

  if (insertedId && msg.mediaId) {
    await persistInboundMedia(db, {
      organizationId,
      channelId,
      messageId: insertedId,
      mediaId: msg.mediaId,
      mimeType: msg.mimeType,
      fileName: msg.fileName,
    });
  }

  try {
    if (created) {
      await maybeAutoAssignOnCreate(db, organizationId, conversation.id);
      await runAutomations(db, {
        organizationId,
        conversationId: conversation.id,
        event: "conversation.created",
        status: "open",
        messageBody: msg.body,
      });
    }
    await runAutomations(db, {
      organizationId,
      conversationId: conversation.id,
      event: "message.inbound",
      status: conversation.status ?? "open",
      messageBody: msg.body,
    });
  } catch {
    // optional
  }

  return true;
}

async function persistInboundMedia(
  db: ReturnType<typeof createDb>,
  opts: {
    organizationId: string;
    channelId: string;
    messageId: string;
    mediaId: string;
    mimeType: string | null | undefined;
    fileName: string | null | undefined;
  },
): Promise<void> {
  const [creds] = await db
    .select()
    .from(channelCredentials)
    .where(eq(channelCredentials.channelId, opts.channelId))
    .limit(1);
  if (!creds?.accessTokenCiphertext) return;

  let accessToken: string;
  try {
    accessToken = openSecret(creds.accessTokenCiphertext);
  } catch {
    return;
  }

  const downloaded = await metaDownloadMedia({
    accessToken,
    mediaId: opts.mediaId,
    apiVersion: process.env.META_GRAPH_API_VERSION,
    fileNameHint: opts.fileName,
  });
  if (!downloaded.ok) return;

  const mimeType = opts.mimeType || downloaded.mimeType;
  const fileName = opts.fileName || downloaded.fileName;
  const ext = fileName.includes(".")
    ? fileName.split(".").pop()!.toLowerCase()
    : "bin";
  const storagePath = `${opts.organizationId}/${opts.messageId}/${randomUUID()}.${ext}`;

  const admin = createApiSupabaseAdmin();
  if (!admin) {
    // Still record attachment metadata without Storage if admin missing
    await db.insert(messageAttachments).values({
      organizationId: opts.organizationId,
      messageId: opts.messageId,
      storagePath: `meta:${opts.mediaId}`,
      fileName,
      mimeType,
      sizeBytes: downloaded.bytes.length,
    });
    return;
  }

  const { error: uploadError } = await admin.storage
    .from("message-media")
    .upload(storagePath, downloaded.bytes, {
      contentType: mimeType,
      upsert: false,
    });
  if (uploadError) return;

  await db.insert(messageAttachments).values({
    organizationId: opts.organizationId,
    messageId: opts.messageId,
    storagePath,
    fileName,
    mimeType,
    sizeBytes: downloaded.bytes.length,
  });
}

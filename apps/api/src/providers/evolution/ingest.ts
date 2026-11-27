import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import {
  channelCredentials,
  channels,
  contacts,
  conversations,
  createDb,
  markWebhookFailed,
  markWebhookProcessed,
  messages,
  maybeAutoAssignOnCreate,
  resolveCsatInboundConversation,
  runAutomations,
  webhookEvents,
} from "@nucleoflow/database";
import {
  parseEvolutionInbound,
  type NormalizedInboundMessage,
} from "@nucleoflow/shared";

function externalEventIdForPayload(payload: unknown): string {
  const inbound = parseEvolutionInbound(payload);
  const ids = inbound
    .map((m) => m.externalMessageId)
    .filter((id): id is string => Boolean(id));
  if (ids.length) {
    return `evo:${ids.sort().join(",")}`;
  }
  const hash = createHash("sha256")
    .update(JSON.stringify(payload ?? null))
    .digest("hex")
    .slice(0, 40);
  return `evo:hash:${hash}`;
}

export async function ingestEvolutionWebhook(opts: {
  databaseUrl: string;
  channelId: string;
  payload: unknown;
  webhookSecretHeader?: string;
}): Promise<{
  accepted: boolean;
  ingested: number;
  reason?: string;
  duplicate?: boolean;
}> {
  const db = createDb(opts.databaseUrl);

  const [channel] = await db
    .select()
    .from(channels)
    .where(eq(channels.id, opts.channelId))
    .limit(1);

  if (!channel) {
    return { accepted: false, ingested: 0, reason: "channel_not_found" };
  }
  if (channel.type !== "whatsapp_evolution") {
    return { accepted: false, ingested: 0, reason: "not_evolution_channel" };
  }

  const [creds] = await db
    .select()
    .from(channelCredentials)
    .where(eq(channelCredentials.channelId, channel.id))
    .limit(1);

  if (creds?.webhookSecret) {
    if (opts.webhookSecretHeader !== creds.webhookSecret) {
      return { accepted: false, ingested: 0, reason: "invalid_webhook_secret" };
    }
  }

  const externalEventId = externalEventIdForPayload(opts.payload);

  let eventId: string;
  try {
    const inserted = await db
      .insert(webhookEvents)
      .values({
        organizationId: channel.organizationId,
        channelId: channel.id,
        provider: "evolution",
        externalEventId,
        payload: opts.payload as Record<string, unknown>,
        status: "received",
        attempts: 0,
      })
      .returning({ id: webhookEvents.id });
    eventId = inserted[0].id;
  } catch (err) {
    const text = err instanceof Error ? err.message.toLowerCase() : "";
    if (text.includes("unique") || text.includes("duplicate") || text.includes("23505")) {
      return {
        accepted: true,
        ingested: 0,
        duplicate: true,
        reason: "duplicate_event",
      };
    }
    throw err;
  }
  const inbound = parseEvolutionInbound(opts.payload).filter((m) => !m.fromMe);
  let ingested = 0;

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
    await markWebhookProcessed(db, eventId);
  } catch (err) {
    const message = err instanceof Error ? err.message : "ingest_failed";
    await markWebhookFailed(db, eventId, message, 1);
    throw err;
  }

  return { accepted: true, ingested };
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

  try {
    await db.insert(messages).values({
      organizationId,
      conversationId: conversation.id,
      direction: "inbound",
      type: "text",
      body: msg.body,
      waMessageId: msg.externalMessageId,
      status: "delivered",
    });
  } catch (err) {
    // Race: unique wa_message_id
    const text = err instanceof Error ? err.message : "";
    if (text.toLowerCase().includes("unique") || text.includes("23505")) {
      return false;
    }
    throw err;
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
    // Automations optional — don't fail webhook ingest
  }

  return true;
}

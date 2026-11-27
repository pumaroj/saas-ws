import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../client.js";
import { csatResponses } from "../schema/csat.js";
import { conversations, messages } from "../schema/messaging.js";

const RATING_RE = /^\s*([1-5])\s*$/;

export function parseCsatRating(body: string | null | undefined): number | null {
  if (!body) return null;
  const m = body.trim().match(RATING_RE);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= 5 ? n : null;
}

/**
 * If the contact has a csat_pending conversation, attach inbound there.
 * When body is 1–5, store rating and clear pending.
 * When body is anything else, abandon survey and reopen the chat.
 */
export async function resolveCsatInboundConversation(
  db: Database,
  opts: {
    organizationId: string;
    contactId: string;
    channelId: string | null;
    body: string;
    externalMessageId?: string | null;
  },
): Promise<{ handled: boolean; conversationId?: string }> {
  const [pending] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.organizationId, opts.organizationId),
        eq(conversations.contactId, opts.contactId),
        eq(conversations.csatPending, true),
      ),
    )
    .orderBy(desc(conversations.updatedAt))
    .limit(1);

  if (!pending) return { handled: false };

  const now = new Date();
  const rating = parseCsatRating(opts.body);

  try {
    await db.insert(messages).values({
      organizationId: opts.organizationId,
      conversationId: pending.id,
      direction: "inbound",
      type: "text",
      body: opts.body,
      waMessageId: opts.externalMessageId ?? undefined,
      status: "delivered",
    });
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    if (text.toLowerCase().includes("unique") || text.includes("23505")) {
      return { handled: true, conversationId: pending.id };
    }
    throw err;
  }

  if (rating != null) {
    await db.insert(csatResponses).values({
      organizationId: opts.organizationId,
      conversationId: pending.id,
      contactId: opts.contactId,
      assigneeId: pending.assigneeId,
      rating,
    });

    await db
      .update(conversations)
      .set({
        csatPending: false,
        channelId: opts.channelId ?? pending.channelId,
        lastMessageAt: now,
        lastMessagePreview: opts.body.slice(0, 180),
        unreadCount: (pending.unreadCount ?? 0) + 1,
        updatedAt: now,
        // keep resolved
      })
      .where(eq(conversations.id, pending.id));
  } else {
    await db
      .update(conversations)
      .set({
        csatPending: false,
        status: "open",
        channelId: opts.channelId ?? pending.channelId,
        lastMessageAt: now,
        lastMessagePreview: opts.body.slice(0, 180),
        unreadCount: (pending.unreadCount ?? 0) + 1,
        updatedAt: now,
      })
      .where(eq(conversations.id, pending.id));
  }

  return { handled: true, conversationId: pending.id };
}

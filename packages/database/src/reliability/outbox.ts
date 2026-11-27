import { and, eq, inArray, lte, sql } from "drizzle-orm";
import type { Database } from "../client.js";
import { messageOutbox } from "../schema/outbox.js";
import { messages } from "../schema/messaging.js";
import { webhookEvents } from "../schema/webhook-events.js";

const BACKOFF_MS = [30_000, 60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];

export function nextBackoff(attempts: number): Date {
  const ms = BACKOFF_MS[Math.min(attempts, BACKOFF_MS.length - 1)] ?? 60_000;
  return new Date(Date.now() + ms);
}

export async function markWebhookProcessed(
  db: Database,
  eventId: string,
): Promise<void> {
  await db
    .update(webhookEvents)
    .set({
      status: "processed",
      processedAt: new Date(),
      errorMessage: null,
    })
    .where(eq(webhookEvents.id, eventId));
}

export async function markWebhookFailed(
  db: Database,
  eventId: string,
  error: string,
  attempts: number,
): Promise<void> {
  const dead = attempts >= 5;
  await db
    .update(webhookEvents)
    .set({
      status: dead ? "dead" : "failed",
      errorMessage: error.slice(0, 2000),
      attempts,
      nextAttemptAt: dead ? null : nextBackoff(attempts),
    })
    .where(eq(webhookEvents.id, eventId));
}

export type OutboxRow = typeof messageOutbox.$inferSelect;

/** Claim due outbox rows for redrive (pending/failed, under max attempts). */
export async function claimDueOutbox(
  db: Database,
  limit = 20,
): Promise<OutboxRow[]> {
  const now = new Date();
  const rows = await db
    .select()
    .from(messageOutbox)
    .where(
      and(
        inArray(messageOutbox.status, ["pending", "failed"]),
        lte(messageOutbox.nextAttemptAt, now),
        sql`${messageOutbox.attempts} < ${messageOutbox.maxAttempts}`,
      ),
    )
    .limit(limit);

  if (!rows.length) return [];

  const ids = rows.map((r) => r.id);
  await db
    .update(messageOutbox)
    .set({ status: "sending", updatedAt: now })
    .where(inArray(messageOutbox.id, ids));

  return rows;
}

export async function markOutboxSent(
  db: Database,
  outboxId: string,
  providerMessageId: string | null,
  messageId?: string | null,
): Promise<void> {
  const now = new Date();
  await db
    .update(messageOutbox)
    .set({
      status: "sent",
      providerMessageId,
      sentAt: now,
      updatedAt: now,
      errorMessage: null,
      messageId: messageId ?? undefined,
    })
    .where(eq(messageOutbox.id, outboxId));

  if (messageId && providerMessageId) {
    await db
      .update(messages)
      .set({ waMessageId: providerMessageId, status: "sent" })
      .where(eq(messages.id, messageId));
  } else if (messageId) {
    await db
      .update(messages)
      .set({ status: "sent" })
      .where(eq(messages.id, messageId));
  }
}

export async function markOutboxFailed(
  db: Database,
  outboxId: string,
  error: string,
  attempts: number,
  maxAttempts: number,
  messageId?: string | null,
): Promise<void> {
  const dead = attempts >= maxAttempts;
  const now = new Date();
  await db
    .update(messageOutbox)
    .set({
      status: dead ? "dead" : "failed",
      attempts,
      errorMessage: error.slice(0, 2000),
      nextAttemptAt: dead ? now : nextBackoff(attempts),
      updatedAt: now,
    })
    .where(eq(messageOutbox.id, outboxId));

  if (messageId) {
    await db
      .update(messages)
      .set({ status: "failed" })
      .where(eq(messages.id, messageId));
  }
}

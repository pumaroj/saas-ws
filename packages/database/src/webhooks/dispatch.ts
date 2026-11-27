import { createHmac, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Database } from "../client.js";
import { orgWebhooks } from "../schema/org-webhooks.js";

const TIMEOUT_MS = 5_000;

export type WebhookEventContext = {
  organizationId: string;
  conversationId: string;
  event: string;
  messageBody?: string | null;
  status?: string | null;
};

function signBody(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body, "utf8").digest("hex");
}

async function postOne(
  db: Database,
  hook: {
    id: string;
    url: string;
    secret: string;
  },
  body: string,
  signature: string,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(hook.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Nucleoflow-Webhooks/1.0",
        "x-nf-signature": `sha256=${signature}`,
        "x-nf-delivery": randomUUID(),
      },
      body,
      signal: controller.signal,
    });

    await db
      .update(orgWebhooks)
      .set({
        lastStatus: res.status,
        lastError: res.ok ? null : `HTTP ${res.status}`,
        lastDeliveredAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(orgWebhooks.id, hook.id));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "delivery_failed";
    await db
      .update(orgWebhooks)
      .set({
        lastStatus: null,
        lastError: msg.slice(0, 500),
        updatedAt: new Date(),
      })
      .where(eq(orgWebhooks.id, hook.id));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fire enabled org webhooks subscribed to this event.
 * Failures are recorded on the hook row; never throws to callers.
 */
export async function dispatchOrgWebhooks(
  db: Database,
  ctx: WebhookEventContext,
): Promise<void> {
  try {
    const hooks = await db
      .select()
      .from(orgWebhooks)
      .where(
        and(
          eq(orgWebhooks.organizationId, ctx.organizationId),
          eq(orgWebhooks.enabled, true),
        ),
      );

    if (!hooks.length) return;

    const payload = {
      id: `evt_${randomUUID().replace(/-/g, "").slice(0, 24)}`,
      event: ctx.event,
      organization_id: ctx.organizationId,
      conversation_id: ctx.conversationId,
      timestamp: new Date().toISOString(),
      data: {
        status: ctx.status ?? null,
        message_body: ctx.messageBody ?? null,
      },
    };
    const body = JSON.stringify(payload);

    await Promise.all(
      hooks
        .filter((h) => {
          const events = (h.events as string[] | null) ?? [];
          return events.includes(ctx.event);
        })
        .map((h) => {
          const signature = signBody(h.secret, body);
          return postOne(
            db,
            { id: h.id, url: h.url, secret: h.secret },
            body,
            signature,
          );
        }),
    );
  } catch {
    // never break inbox/ingest
  }
}

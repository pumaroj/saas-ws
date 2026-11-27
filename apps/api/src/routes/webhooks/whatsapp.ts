import { createHash } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { createDb, webhookEvents } from "@nucleoflow/database";
import { isValidMetaSignature } from "../../lib/meta-signature.js";
import { ingestMetaWebhook } from "../../providers/meta/ingest.js";
import type { Env } from "../../env.js";

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: Buffer;
  }
}

function metaExternalEventId(
  payload: Record<string, unknown>,
  raw: Buffer,
): string {
  const entry = Array.isArray(payload.entry) ? payload.entry : [];
  const parts: string[] = [];
  for (const item of entry) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    if (e.id != null) parts.push(String(e.id));
    const changes = Array.isArray(e.changes) ? e.changes : [];
    for (const ch of changes) {
      if (!ch || typeof ch !== "object") continue;
      const value = (ch as Record<string, unknown>).value as
        | Record<string, unknown>
        | undefined;
      const messages = Array.isArray(value?.messages) ? value.messages : [];
      for (const m of messages) {
        if (m && typeof m === "object" && (m as { id?: string }).id) {
          parts.push(String((m as { id: string }).id));
        }
      }
      const statuses = Array.isArray(value?.statuses) ? value.statuses : [];
      for (const s of statuses) {
        if (s && typeof s === "object" && (s as { id?: string }).id) {
          parts.push(`st:${String((s as { id: string }).id)}`);
        }
      }
    }
  }
  if (parts.length) return `meta:${parts.join("|")}`.slice(0, 500);
  const hash = createHash("sha256").update(raw).digest("hex").slice(0, 40);
  return `meta:hash:${hash}`;
}

export const whatsappWebhookRoutes: FastifyPluginAsync<{ env: Env }> = async (
  app,
  opts,
) => {
  const { env } = opts;

  app.addContentTypeParser(
    "application/json",
    { parseAs: "buffer" },
    (req, body, done) => {
      try {
        const buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
        req.rawBody = buf;
        const json = buf.length ? JSON.parse(buf.toString("utf8")) : {};
        done(null, json);
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );

  app.get("/webhooks/whatsapp", async (request, reply) => {
    const query = request.query as Record<string, string | undefined>;
    const mode = query["hub.mode"];
    const token = query["hub.verify_token"];
    const challenge = query["hub.challenge"];

    if (!env.META_WEBHOOK_VERIFY_TOKEN) {
      return reply.code(503).send({
        error: "verify_token_not_configured",
        message: "Set META_WEBHOOK_VERIFY_TOKEN before connecting Meta webhooks",
      });
    }

    if (mode === "subscribe" && token && challenge) {
      if (token === env.META_WEBHOOK_VERIFY_TOKEN) {
        return reply.type("text/plain").send(challenge);
      }
      return reply.code(403).send("Forbidden");
    }

    return reply.code(400).send({
      error: "invalid_verification_request",
      message: "Missing hub.mode, hub.verify_token, or hub.challenge",
    });
  });

  app.post("/webhooks/whatsapp", async (request, reply) => {
    const signature = request.headers["x-hub-signature-256"] as string | undefined;
    const raw = request.rawBody ?? Buffer.from(JSON.stringify(request.body ?? {}));

    if (env.META_APP_SECRET) {
      if (!isValidMetaSignature(raw, signature, env.META_APP_SECRET)) {
        request.log.warn("whatsapp.webhook.invalid_signature");
        return reply.code(401).send({ error: "invalid_signature" });
      }
    } else {
      request.log.warn(
        { event: "whatsapp.webhook.signature_skipped" },
        "META_APP_SECRET not set — accepting without signature (dev only)",
      );
    }

    const payload = (request.body ?? {}) as Record<string, unknown>;
    let webhookEventId: string | undefined;
    let duplicate = false;

    if (env.DATABASE_URL) {
      try {
        const db = createDb(env.DATABASE_URL);
        const externalEventId = metaExternalEventId(payload, raw);

        try {
          const inserted = await db
            .insert(webhookEvents)
            .values({
              provider: "meta_whatsapp",
              externalEventId,
              payload,
              status: "received",
              attempts: 0,
            })
            .returning({ id: webhookEvents.id });
          webhookEventId = inserted[0]?.id;
        } catch (err) {
          const text = err instanceof Error ? err.message.toLowerCase() : "";
          if (
            text.includes("unique") ||
            text.includes("duplicate") ||
            text.includes("23505")
          ) {
            duplicate = true;
          } else {
            throw err;
          }
        }

        if (!duplicate && webhookEventId) {
          try {
            const result = await ingestMetaWebhook({
              databaseUrl: env.DATABASE_URL,
              payload,
              webhookEventId,
            });
            return reply.code(200).send({
              received: true,
              ingested: result.ingested,
              statuses: result.statuses,
            });
          } catch (err) {
            request.log.error({ err }, "whatsapp.webhook.ingest_failed");
            // Still 200 so Meta does not infinite-retry on app bugs
            return reply.code(200).send({ received: true, ingest_error: true });
          }
        }
      } catch (err) {
        request.log.error({ err }, "whatsapp.webhook.persist_failed");
      }
    }

    return reply.code(200).send({ received: true, duplicate });
  });
};

import type { FastifyPluginAsync } from "fastify";
import {
  channelCredentials,
  channels,
  claimDueOutbox,
  createDb,
  markOutboxFailed,
  markOutboxSent,
} from "@nucleoflow/database";
import {
  evolutionSendMedia,
  evolutionSendText,
  metaSendMediaFromUrl,
  metaSendTemplate,
  metaSendText,
} from "@nucleoflow/shared";
import { eq } from "drizzle-orm";
import type { Env } from "../../env.js";

export const redriveRoutes: FastifyPluginAsync<{ env: Env }> = async (
  app,
  opts,
) => {
  const { env } = opts;

  /** POST /api/v1/jobs/outbox/redrive — header x-nf-job-secret */
  app.post("/jobs/outbox/redrive", async (request, reply) => {
    const secret = env.INTERNAL_JOB_SECRET;
    if (!secret) {
      return reply.code(503).send({ error: "INTERNAL_JOB_SECRET not set" });
    }
    const header = request.headers["x-nf-job-secret"];
    if (header !== secret) {
      return reply.code(401).send({ error: "unauthorized" });
    }
    if (!env.DATABASE_URL) {
      return reply.code(503).send({ error: "DATABASE_URL not set" });
    }

    const db = createDb(env.DATABASE_URL);
    const rows = await claimDueOutbox(db, 25);
    let sent = 0;
    let failed = 0;

    for (const row of rows) {
      const attempts = row.attempts + 1;
      try {
        if (!row.channelId) {
          await markOutboxFailed(
            db,
            row.id,
            "missing channel",
            attempts,
            row.maxAttempts,
            row.messageId,
          );
          failed += 1;
          continue;
        }

        const phone = String(row.payload?.phone_e164 ?? "");
        let messageId: string | null = null;

        if (row.provider === "meta_whatsapp") {
          const [channel] = await db
            .select()
            .from(channels)
            .where(eq(channels.id, row.channelId))
            .limit(1);
          const [creds] = await db
            .select()
            .from(channelCredentials)
            .where(eq(channelCredentials.channelId, row.channelId))
            .limit(1);

          if (!creds?.accessTokenCiphertext || !channel?.phoneNumberId) {
            throw new Error("missing meta credentials");
          }

          const meta = {
            accessToken: creds.accessTokenCiphertext,
            phoneNumberId: channel.phoneNumberId,
            apiVersion: env.META_GRAPH_API_VERSION,
          };

          if (row.kind === "template") {
            const result = await metaSendTemplate(meta, phone, {
              name: String(row.payload?.template_name ?? ""),
              language: String(row.payload?.template_language ?? "es"),
              bodyParams: Array.isArray(row.payload?.body_params)
                ? (row.payload.body_params as string[])
                : undefined,
            });
            if (!result.ok) throw new Error(result.error);
            messageId = result.messageId;
          } else if (row.kind === "text") {
            const result = await metaSendText(
              meta,
              phone,
              String(row.payload?.body ?? ""),
            );
            if (!result.ok) throw new Error(result.error);
            messageId = result.messageId;
          } else if (row.kind === "media") {
            const result = await metaSendMediaFromUrl(meta, phone, {
              mediaUrl: String(row.payload?.media_url ?? ""),
              mimeType: String(
                row.payload?.mime_type ?? "application/octet-stream",
              ),
              fileName: String(row.payload?.file_name ?? "file"),
              caption: String(row.payload?.caption ?? "") || undefined,
            });
            if (!result.ok) throw new Error(result.error);
            messageId = result.messageId;
          } else {
            throw new Error(`unsupported kind ${row.kind} for meta`);
          }
        } else if (row.provider === "evolution") {
          const [creds] = await db
            .select()
            .from(channelCredentials)
            .where(eq(channelCredentials.channelId, row.channelId))
            .limit(1);

          if (
            !creds?.providerBaseUrl ||
            !creds.providerInstance ||
            !creds.accessTokenCiphertext
          ) {
            throw new Error("missing evolution credentials");
          }

          const evo = {
            baseUrl: creds.providerBaseUrl,
            apiKey: creds.accessTokenCiphertext,
            instance: creds.providerInstance,
          };

          if (row.kind === "text" || row.kind === "template") {
            const result = await evolutionSendText(
              evo,
              phone,
              String(row.payload?.body ?? ""),
            );
            if (!result.ok) throw new Error(result.error);
            messageId = result.messageId;
          } else if (row.kind === "media") {
            const result = await evolutionSendMedia(evo, phone, {
              mediaUrl: String(row.payload?.media_url ?? ""),
              mimeType: String(
                row.payload?.mime_type ?? "application/octet-stream",
              ),
              fileName: String(row.payload?.file_name ?? "file"),
              caption: String(row.payload?.caption ?? "") || undefined,
            });
            if (!result.ok) throw new Error(result.error);
            messageId = result.messageId;
          } else {
            throw new Error(`unsupported kind ${row.kind}`);
          }
        } else {
          throw new Error(`unsupported provider ${row.provider}`);
        }

        await markOutboxSent(db, row.id, messageId, row.messageId);
        sent += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "redrive_failed";
        await markOutboxFailed(
          db,
          row.id,
          msg,
          attempts,
          row.maxAttempts,
          row.messageId,
        );
        failed += 1;
      }
    }

    return reply.send({ claimed: rows.length, sent, failed });
  });
};

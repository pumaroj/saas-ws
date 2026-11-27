import type { FastifyPluginAsync } from "fastify";
import type { Env } from "../../env.js";
import { ingestEvolutionWebhook } from "../../providers/evolution/ingest.js";

export const evolutionWebhookRoutes: FastifyPluginAsync<{ env: Env }> = async (
  app,
  opts,
) => {
  const { env } = opts;

  app.post("/webhooks/evolution/:channelId", async (request, reply) => {
    if (!env.DATABASE_URL) {
      return reply.code(503).send({ error: "database_not_configured" });
    }

    const { channelId } = request.params as { channelId: string };
    const secretHeader =
      (request.headers["x-nf-webhook-secret"] as string | undefined) ??
      (request.headers["apikey"] as string | undefined);

    try {
      const result = await ingestEvolutionWebhook({
        databaseUrl: env.DATABASE_URL,
        channelId,
        payload: request.body,
        webhookSecretHeader: secretHeader,
      });

      if (!result.accepted) {
        const code = result.reason === "invalid_webhook_secret" ? 401 : 404;
        return reply.code(code).send({ error: result.reason });
      }

      return reply.code(200).send({
        received: true,
        ingested: result.ingested,
      });
    } catch (err) {
      request.log.error({ err }, "evolution.webhook.failed");
      return reply.code(200).send({ received: true, ingested: 0, error: "ingest_failed" });
    }
  });
};

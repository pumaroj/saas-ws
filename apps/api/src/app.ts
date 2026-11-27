import Fastify from "fastify";
import cors from "@fastify/cors";
import type { Env } from "./env.js";
import { healthRoutes } from "./routes/health.js";
import { redriveRoutes } from "./routes/jobs/redrive.js";
import { publicOrgRoutes } from "./routes/public/org.js";
import { evolutionWebhookRoutes } from "./routes/webhooks/evolution.js";
import { whatsappWebhookRoutes } from "./routes/webhooks/whatsapp.js";

export async function buildApp(env: Env) {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === "production" ? "info" : "debug",
      redact: [
        "req.headers.authorization",
        "req.headers[\"x-hub-signature-256\"]",
        "req.headers.apikey",
        "req.headers[\"x-api-key\"]",
        "req.headers[\"x-nf-webhook-secret\"]",
      ],
    },
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      // Dev: any localhost port (web/marketing auto-pick free ports)
      if (!origin || origin === env.APP_URL || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    credentials: true,
  });

  await app.register(healthRoutes);
  await app.register(whatsappWebhookRoutes, { prefix: "/api/v1", env });
  await app.register(evolutionWebhookRoutes, { prefix: "/api/v1", env });
  await app.register(redriveRoutes, { prefix: "/api/v1", env });
  await app.register(publicOrgRoutes, { prefix: "/api/v1", env });

  return app;
}


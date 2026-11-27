import type { FastifyPluginAsync } from "fastify";
import { APP_NAME, APP_VERSION } from "@nucleoflow/shared";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async () => ({
    status: "ok",
    service: APP_NAME,
    version: APP_VERSION,
    timestamp: new Date().toISOString(),
  }));
};

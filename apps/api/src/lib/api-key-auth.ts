import type { FastifyRequest } from "fastify";
import {
  createDb,
  hasScope,
  verifyOrgApiKey,
  type VerifiedApiKey,
} from "@nucleoflow/database";

export function extractApiKey(req: FastifyRequest): string | null {
  const header = req.headers["x-api-key"];
  if (typeof header === "string" && header.trim()) return header.trim();

  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

export async function authenticateApiKey(
  databaseUrl: string | undefined,
  req: FastifyRequest,
  neededScope = "read",
): Promise<
  | { ok: true; key: VerifiedApiKey }
  | { ok: false; status: number; error: string }
> {
  if (!databaseUrl) {
    return { ok: false, status: 503, error: "database_unavailable" };
  }

  const plaintext = extractApiKey(req);
  if (!plaintext) {
    return {
      ok: false,
      status: 401,
      error: "missing_api_key",
    };
  }

  const db = createDb(databaseUrl);
  const key = await verifyOrgApiKey(db, plaintext);
  if (!key) {
    return { ok: false, status: 401, error: "invalid_api_key" };
  }

  if (!hasScope(key.scopes, neededScope)) {
    return { ok: false, status: 403, error: "insufficient_scope" };
  }

  return { ok: true, key };
}

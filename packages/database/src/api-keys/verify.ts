import { createHash } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "../client.js";
import { orgApiKeys } from "../schema/api-keys.js";

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext, "utf8").digest("hex");
}

export type VerifiedApiKey = {
  keyId: string;
  organizationId: string;
  scopes: string[];
  name: string;
};

/**
 * Lookup active API key by plaintext (Bearer / X-API-Key).
 * Updates last_used_at on success.
 */
export async function verifyOrgApiKey(
  db: Database,
  plaintext: string,
): Promise<VerifiedApiKey | null> {
  const raw = plaintext.trim();
  if (!raw || raw.length < 20) return null;

  const keyHash = hashApiKey(raw);
  const [row] = await db
    .select()
    .from(orgApiKeys)
    .where(
      and(eq(orgApiKeys.keyHash, keyHash), isNull(orgApiKeys.revokedAt)),
    )
    .limit(1);

  if (!row) return null;

  await db
    .update(orgApiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(orgApiKeys.id, row.id));

  return {
    keyId: row.id,
    organizationId: row.organizationId,
    scopes: (row.scopes as string[]) ?? ["read"],
    name: row.name,
  };
}

export function hasScope(scopes: string[], needed: string): boolean {
  if (scopes.includes("*") || scopes.includes("admin")) return true;
  return scopes.includes(needed);
}

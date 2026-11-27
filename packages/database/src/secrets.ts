import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Channel secret seal/open (AES-256-GCM).
 * Format: `nfenc:v1:<iv_b64url>.<tag_b64url>.<ct_b64url>`
 * Legacy plaintext rows still open when they lack the prefix.
 */
const PREFIX = "nfenc:v1:";

function deriveKey(material: string): Buffer {
  // Accept raw 32-byte base64/hex, or any passphrase hashed to 32 bytes.
  const trimmed = material.trim();
  if (/^[A-Fa-f0-9]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  try {
    const b64 = Buffer.from(trimmed, "base64");
    if (b64.length === 32) return b64;
  } catch {
    // fall through
  }
  return createHash("sha256").update(trimmed, "utf8").digest();
}

export function isSealedSecret(value: string): boolean {
  return value.startsWith(PREFIX);
}

export function sealSecret(
  plain: string,
  keyMaterial: string | undefined = process.env.ENCRYPTION_KEY,
): string {
  if (!plain) return plain;
  if (!keyMaterial?.trim()) return plain;
  if (isSealedSecret(plain)) return plain;

  const key = deriveKey(keyMaterial);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return (
    PREFIX +
    [iv, tag, ciphertext].map((b) => b.toString("base64url")).join(".")
  );
}

export function openSecret(
  stored: string,
  keyMaterial: string | undefined = process.env.ENCRYPTION_KEY,
): string {
  if (!stored) return stored;
  if (!isSealedSecret(stored)) return stored;
  if (!keyMaterial?.trim()) {
    throw new Error(
      "ENCRYPTION_KEY required to decrypt channel credentials. Set it in .env.local.",
    );
  }
  const parts = stored.slice(PREFIX.length).split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid sealed secret format.");
  }
  const [ivB64, tagB64, ctB64] = parts;
  const key = deriveKey(keyMaterial);
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(ctB64, "base64url");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}

/** Generate a random 32-byte key as base64 (for ENCRYPTION_KEY). */
export function generateEncryptionKey(): string {
  return randomBytes(32).toString("base64");
}

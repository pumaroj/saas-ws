/**
 * Seal plaintext channel_credentials.access_token_ciphertext with ENCRYPTION_KEY.
 * Safe to re-run: already-sealed values are skipped.
 */
import { createRequire } from "module";
import { readFileSync } from "fs";
import { resolve } from "path";
import { createHash, createCipheriv, randomBytes } from "crypto";

const require = createRequire(resolve("d:/saas-whatsapp/apps/web/package.json"));
const { createClient } = require("@supabase/supabase-js");

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const PREFIX = "nfenc:v1:";
const keyMaterial = env("ENCRYPTION_KEY");
if (!keyMaterial) {
  console.error("Set ENCRYPTION_KEY in .env.local first.");
  process.exit(1);
}

function deriveKey(material) {
  const trimmed = material.trim();
  if (/^[A-Fa-f0-9]{64}$/.test(trimmed)) return Buffer.from(trimmed, "hex");
  try {
    const b64 = Buffer.from(trimmed, "base64");
    if (b64.length === 32) return b64;
  } catch {
    /* ignore */
  }
  return createHash("sha256").update(trimmed, "utf8").digest();
}

function seal(plain) {
  if (!plain || plain.startsWith(PREFIX)) return plain;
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

const url = env("NEXT_PUBLIC_SUPABASE_URL") || env("SUPABASE_URL");
const key = env("SUPABASE_SERVICE_ROLE_KEY");
const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error } = await admin
  .from("channel_credentials")
  .select("id, access_token_ciphertext");
if (error) {
  console.error(error);
  process.exit(1);
}

let sealed = 0;
let skipped = 0;
for (const row of data || []) {
  const raw = row.access_token_ciphertext;
  if (!raw) {
    skipped += 1;
    continue;
  }
  if (raw.startsWith(PREFIX)) {
    skipped += 1;
    continue;
  }
  const next = seal(raw);
  const { error: upErr } = await admin
    .from("channel_credentials")
    .update({
      access_token_ciphertext: next,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  if (upErr) {
    console.error(row.id, upErr.message);
    process.exit(1);
  }
  sealed += 1;
}

console.log(JSON.stringify({ sealed, skipped, total: (data || []).length }));

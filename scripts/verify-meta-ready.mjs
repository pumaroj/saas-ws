import { createRequire } from "module";
import { readFileSync } from "fs";
import { resolve } from "path";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";

const require = createRequire(resolve("d:/saas-whatsapp/apps/web/package.json"));
const { createClient } = require("@supabase/supabase-js");

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const ENC_PREFIX = "nfenc:v1:";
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
function sealSecret(plain) {
  const keyMaterial = env("ENCRYPTION_KEY");
  if (!plain || !keyMaterial || plain.startsWith(ENC_PREFIX)) return plain;
  const key = deriveKey(keyMaterial);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return (
    ENC_PREFIX +
    [iv, tag, ciphertext].map((b) => b.toString("base64url")).join(".")
  );
}
function openSecret(stored) {
  if (!stored || !stored.startsWith(ENC_PREFIX)) return stored;
  const keyMaterial = env("ENCRYPTION_KEY");
  if (!keyMaterial) throw new Error("ENCRYPTION_KEY required");
  const [ivB64, tagB64, ctB64] = stored.slice(ENC_PREFIX.length).split(".");
  const key = deriveKey(keyMaterial);
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ctB64, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

const token = env("META_TEST_ACCESS_TOKEN");
const phoneId = env("META_TEST_PHONE_NUMBER_ID");
const waba = env("META_TEST_WABA_ID");
const ver = env("META_GRAPH_API_VERSION") || "v21.0";
const appId = env("META_APP_ID");
const appSecret = env("META_APP_SECRET");

console.log(
  JSON.stringify({
    token_len: token.length,
    phone_id: phoneId,
    waba_id: waba,
    graph: ver,
  }),
);

async function get(path, tok) {
  const r = await fetch(`https://graph.facebook.com/${ver}/${path}`, {
    headers: { Authorization: `Bearer ${tok}` },
  });
  const j = await r.json();
  return { status: r.status, body: j };
}

const phone = await get(
  `${phoneId}?fields=id,display_phone_number,verified_name`,
  token,
);
console.log(
  "PHONE",
  JSON.stringify({
    status: phone.status,
    id: phone.body.id ?? null,
    display: phone.body.display_phone_number ?? null,
    err: phone.body.error?.message?.slice(0, 140) ?? null,
  }),
);

const phones = await get(
  `${waba}/phone_numbers?fields=id,display_phone_number`,
  token,
);
console.log(
  "WABA_PHONES",
  JSON.stringify({
    status: phones.status,
    ids: (phones.body.data || []).map((p) => ({
      id: p.id,
      display: p.display_phone_number,
    })),
    err: phones.body.error?.message?.slice(0, 140) ?? null,
  }),
);

const dbg = await fetch(
  `https://graph.facebook.com/${ver}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appId + "|" + appSecret)}`,
);
const dj = await dbg.json();
const d = dj.data || {};
const now = Math.floor(Date.now() / 1000);
console.log(
  "TOKEN",
  JSON.stringify({
    is_valid: d.is_valid,
    type: d.type,
    expires_at: d.expires_at,
    hours_left:
      d.expires_at && d.expires_at > 0
        ? Math.round((d.expires_at - now) / 3600)
        : null,
    scopes: (d.scopes || []).slice(0, 10),
    err: dj.error?.message?.slice(0, 100) ?? null,
  }),
);

const sb = createClient(
  env("SUPABASE_URL") || env("NEXT_PUBLIC_SUPABASE_URL"),
  env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY"),
  { auth: { persistSession: false } },
);

const { data: ch } = await sb
  .from("channels")
  .select("id, name, phone_number_id, waba_id, status")
  .eq("type", "whatsapp_cloud")
  .limit(1)
  .maybeSingle();

const { data: cred } = ch
  ? await sb
      .from("channel_credentials")
      .select("access_token_ciphertext")
      .eq("channel_id", ch.id)
      .maybeSingle()
  : { data: null };

const channelTokenSealed = cred?.access_token_ciphertext || "";
let channelTokenPlain = "";
try {
  channelTokenPlain = channelTokenSealed
    ? openSecret(channelTokenSealed)
    : "";
} catch (err) {
  channelTokenPlain = "";
  console.log(
    "CHANNEL_TOKEN_DECRYPT",
    err instanceof Error ? err.message : String(err),
  );
}
console.log(
  "CHANNEL",
  JSON.stringify({
    name: ch?.name ?? null,
    status: ch?.status ?? null,
    phone_id: ch?.phone_number_id ?? null,
    phone_matches_env: ch?.phone_number_id === phoneId,
    token_matches_env: Boolean(token) && channelTokenPlain === token,
    token_sealed: channelTokenSealed.startsWith(ENC_PREFIX),
    token_len: channelTokenPlain.length,
  }),
);

// If channel token outdated, sync from env (sealed when ENCRYPTION_KEY set)
if (ch && token && channelTokenPlain !== token) {
  const { error } = await sb
    .from("channel_credentials")
    .update({
      access_token_ciphertext: sealSecret(token),
      updated_at: new Date().toISOString(),
    })
    .eq("channel_id", ch.id);
  console.log("SYNC_TOKEN", error ? error.message : "OK");
}

if (ch && phoneId && ch.phone_number_id !== phoneId) {
  // Prefer Graph-confirmed id if env phone works
  if (phone.status === 200 && phone.body.id) {
    const { error } = await sb
      .from("channels")
      .update({
        phone_number_id: phone.body.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ch.id);
    console.log("SYNC_PHONE", error ? error.message : phone.body.id);
  }
}

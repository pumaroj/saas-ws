import { createRequire } from "module";
import { readFileSync } from "fs";
import { resolve } from "path";

const require = createRequire(resolve("d:/saas-whatsapp/apps/web/package.json"));
const { createClient } = require("@supabase/supabase-js");

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const sb = createClient(
  env("SUPABASE_URL") || env("NEXT_PUBLIC_SUPABASE_URL"),
  env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY"),
  { auth: { persistSession: false } },
);

const { data: ch } = await sb
  .from("channels")
  .select("id, phone_number_id, waba_id, status")
  .eq("type", "whatsapp_cloud")
  .limit(1)
  .maybeSingle();

const { data: cred } = await sb
  .from("channel_credentials")
  .select("access_token_ciphertext")
  .eq("channel_id", ch.id)
  .maybeSingle();

const token = cred?.access_token_ciphertext || "";
const envToken = env("META_TEST_ACCESS_TOKEN");
const ver = env("META_GRAPH_API_VERSION") || "v21.0";
const appId = env("META_APP_ID");
const appSecret = env("META_APP_SECRET");

console.log(
  JSON.stringify({
    ch_phone: ch?.phone_number_id,
    waba: ch?.waba_id,
    token_len: token.length,
    env_token_same: token === envToken,
  }),
);

async function probe(label, phoneId, tok) {
  const url = `https://graph.facebook.com/${ver}/${phoneId}?fields=id,display_phone_number,verified_name`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
  const j = await r.json();
  console.log(
    label,
    JSON.stringify({
      status: r.status,
      id: j.id ?? null,
      display: j.display_phone_number ?? null,
      err: j.error?.message?.slice(0, 140) ?? null,
      code: j.error?.code ?? null,
    }),
  );
}

const ids = [
  ch.phone_number_id,
  "1436887292854156",
  "1436807292854156",
].filter((v, i, a) => v && a.indexOf(v) === i);

for (const id of ids) {
  await probe(`DB_${id.slice(-6)}`, id, token);
  if (envToken && envToken !== token) {
    await probe(`ENV_${id.slice(-6)}`, id, envToken);
  }
}

// List phone numbers on WABA if possible
if (ch?.waba_id) {
  const r = await fetch(
    `https://graph.facebook.com/${ver}/${ch.waba_id}/phone_numbers?fields=id,display_phone_number,verified_name`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const j = await r.json();
  console.log(
    "WABA_PHONES",
    JSON.stringify({
      status: r.status,
      ids: (j.data || []).map((p) => ({
        id: p.id,
        display: p.display_phone_number,
      })),
      err: j.error?.message?.slice(0, 140) ?? null,
    }),
  );
}

const dbg = await fetch(
  `https://graph.facebook.com/${ver}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appId + "|" + appSecret)}`,
);
const dj = await dbg.json();
const d = dj.data || {};
console.log(
  "DEBUG",
  JSON.stringify({
    is_valid: d.is_valid,
    type: d.type,
    app_id: d.app_id,
    expires_at: d.expires_at,
    scopes: (d.scopes || []).slice(0, 15),
    error: dj.error?.message?.slice(0, 120) ?? null,
  }),
);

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
  .select("id, phone_number_id")
  .eq("type", "whatsapp_cloud")
  .limit(1)
  .maybeSingle();
const { data: cred } = await sb
  .from("channel_credentials")
  .select("access_token_ciphertext")
  .eq("channel_id", ch.id)
  .maybeSingle();

const ver = env("META_GRAPH_API_VERSION") || "v21.0";
const phoneNumberId = ch.phone_number_id;
const token = cred.access_token_ciphertext;
const to = "393514580192";

console.log("USING_PHONE_ID", phoneNumberId);

// Live send test (same text as UI retry)
const res = await fetch(
  `https://graph.facebook.com/${ver}/${phoneNumberId}/messages`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { preview_url: false, body: "hola (retry desde BC)" },
    }),
  },
);
const raw = await res.json();
console.log(
  "SEND",
  JSON.stringify({
    status: res.status,
    message_id: raw.messages?.[0]?.id ?? null,
    err: raw.error?.message?.slice(0, 200) ?? null,
    code: raw.error?.code ?? null,
    subcode: raw.error?.error_subcode ?? null,
  }),
);

// Mark stuck pending message if send ok
if (res.ok && raw.messages?.[0]?.id) {
  const { data: upd } = await sb
    .from("messages")
    .update({
      status: "sent",
      wa_message_id: raw.messages[0].id,
    })
    .eq("status", "pending")
    .eq("direction", "outbound")
    .select("id, status, wa_message_id");
  console.log("MARKED", JSON.stringify(upd));
}

const { data: out, error: oe } = await sb
  .from("message_outbox")
  .select("id, status, attempts, last_error, created_at")
  .order("created_at", { ascending: false })
  .limit(5);
console.log("OUTBOX_ERR", oe?.message ?? null);
console.log("OUTBOX", JSON.stringify(out));

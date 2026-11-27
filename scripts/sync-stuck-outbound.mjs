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

// Sync messages that outbox already marked sent
const { data: boxes } = await sb
  .from("message_outbox")
  .select("message_id, provider_message_id, status")
  .eq("status", "sent")
  .not("message_id", "is", null);

let fixed = 0;
for (const b of boxes ?? []) {
  const { data: msg } = await sb
    .from("messages")
    .select("id, status, wa_message_id, body")
    .eq("id", b.message_id)
    .maybeSingle();
  if (!msg) continue;
  if (msg.status === "sent" && msg.wa_message_id) continue;
  const { error } = await sb
    .from("messages")
    .update({
      status: "sent",
      wa_message_id: b.provider_message_id,
    })
    .eq("id", msg.id);
  if (!error) {
    fixed += 1;
    console.log("FIXED", msg.id, msg.body);
  } else {
    console.log("ERR", error.message);
  }
}
console.log("FIXED_COUNT", fixed);

// Subscribe WABA to app (helps Meta deliver webhooks)
const token = env("META_TEST_ACCESS_TOKEN");
const waba = env("META_TEST_WABA_ID");
const ver = env("META_GRAPH_API_VERSION") || "v21.0";
if (token && waba) {
  const r = await fetch(
    `https://graph.facebook.com/${ver}/${waba}/subscribed_apps`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  const j = await r.json();
  console.log("SUBSCRIBE_WABA", r.status, JSON.stringify(j).slice(0, 200));

  const g = await fetch(
    `https://graph.facebook.com/${ver}/${waba}/subscribed_apps`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const gj = await g.json();
  console.log("SUBSCRIBED_LIST", g.status, JSON.stringify(gj).slice(0, 300));
}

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

const { data: msgs } = await sb
  .from("messages")
  .select("direction, body, status, created_at, wa_message_id")
  .order("created_at", { ascending: false })
  .limit(15);
console.log("MSGS", JSON.stringify(msgs, null, 2));

const { data: ev, error } = await sb
  .from("webhook_events")
  .select("id, status, last_error, created_at, provider")
  .order("created_at", { ascending: false })
  .limit(10);
console.log("EVENTS_ERR", error?.message ?? null);
console.log("EVENTS", JSON.stringify(ev, null, 2));

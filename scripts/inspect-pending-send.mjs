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
  .select("id, direction, status, body, wa_message_id, created_at")
  .order("created_at", { ascending: false })
  .limit(10);
console.log("MSGS", JSON.stringify(msgs, null, 2));

const { data: out, error: oe } = await sb
  .from("message_outbox")
  .select(
    "id, status, attempts, error_message, provider_message_id, message_id, created_at, updated_at",
  )
  .order("created_at", { ascending: false })
  .limit(10);
console.log("OUTBOX_ERR", oe?.message ?? null);
console.log("OUTBOX", JSON.stringify(out, null, 2));

const { data: ev } = await sb
  .from("webhook_events")
  .select("id, status, last_error, created_at, provider")
  .order("created_at", { ascending: false })
  .limit(10);
console.log("EVENTS", JSON.stringify(ev, null, 2));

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
  env("NEXT_PUBLIC_SUPABASE_URL") || env("SUPABASE_URL"),
  env("SUPABASE_SERVICE_ROLE_KEY"),
);

const { data: msgs } = await sb
  .from("messages")
  .select("id, body, type, status, created_at")
  .ilike("body", "%imagen%")
  .order("created_at", { ascending: false })
  .limit(5);
console.log("msgs", JSON.stringify(msgs, null, 2));
const ids = (msgs || []).map((m) => m.id);
if (!ids.length) process.exit(0);
const { data: atts } = await sb
  .from("message_attachments")
  .select("*")
  .in("message_id", ids);
console.log("atts", JSON.stringify(atts, null, 2));

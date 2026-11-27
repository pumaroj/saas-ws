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

const url = env("NEXT_PUBLIC_SUPABASE_URL") || env("SUPABASE_URL");
const service = env("SUPABASE_SERVICE_ROLE_KEY");
const sb = createClient(url, service);

const { data: msgs } = await sb
  .from("messages")
  .select("id, direction, body, type, status, created_at, conversation_id")
  .or("body.ilike.%imagen%,type.eq.image")
  .order("created_at", { ascending: false })
  .limit(8);

console.log("MESSAGES", JSON.stringify(msgs, null, 2));
const ids = (msgs || []).map((m) => m.id);
const { data: atts } = await sb
  .from("message_attachments")
  .select("*")
  .in("message_id", ids);
console.log("ATTS_COUNT", (atts || []).length);
console.log("ATTS", JSON.stringify(atts, null, 2));

for (const a of atts || []) {
  const { data, error } = await sb.storage
    .from("message-media")
    .createSignedUrl(a.storage_path, 3600);
  console.log("SIGN", {
    path: a.storage_path.slice(0, 48),
    ok: Boolean(data?.signedUrl),
    err: error?.message ?? null,
    urlPrefix: data?.signedUrl?.slice(0, 60) ?? null,
  });
}

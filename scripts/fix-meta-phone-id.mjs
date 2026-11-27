import { createRequire } from "module";
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

const require = createRequire(resolve("d:/saas-whatsapp/apps/web/package.json"));
const { createClient } = require("@supabase/supabase-js");

const envPath = "d:/saas-whatsapp/.env.local";
const envText = readFileSync(envPath, "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const CORRECT = "1436807292854156";
const WRONG = "1436887292854156";

// Fix .env.local
const fixedEnv = envText.split(/\r?\n/).map((line) => {
  if (line.startsWith("META_TEST_PHONE_NUMBER_ID=")) {
    return `META_TEST_PHONE_NUMBER_ID=${CORRECT}`;
  }
  return line.replaceAll(WRONG, CORRECT);
}).join("\n");
writeFileSync(envPath, fixedEnv);
console.log("ENV_PHONE", CORRECT);

const sb = createClient(
  env("SUPABASE_URL") || env("NEXT_PUBLIC_SUPABASE_URL"),
  env("SUPABASE_SERVICE_ROLE_KEY") || env("SUPABASE_SECRET_KEY"),
  { auth: { persistSession: false } },
);

const { data: channels, error } = await sb
  .from("channels")
  .select("id, name, phone_number_id")
  .eq("type", "whatsapp_cloud");
if (error) {
  console.error(error.message);
  process.exit(1);
}
console.log("BEFORE", JSON.stringify(channels));

for (const ch of channels ?? []) {
  const { data, error: e2 } = await sb
    .from("channels")
    .update({
      phone_number_id: CORRECT,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ch.id)
    .select("id, phone_number_id");
  if (e2) console.error(e2.message);
  else console.log("UPDATED", JSON.stringify(data));
}

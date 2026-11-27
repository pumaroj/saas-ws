import { readFileSync } from "fs";

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const url = env("NEXT_PUBLIC_SUPABASE_URL") || env("SUPABASE_URL");
const key = env("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !key) {
  console.error("missing supabase admin env");
  process.exit(1);
}

const r = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=50`, {
  headers: { Authorization: `Bearer ${key}`, apikey: key },
});
const j = await r.json();
const users = (j.users || []).map((u) => ({
  email: u.email,
  created: u.created_at,
  confirmed: Boolean(u.email_confirmed_at),
  id: String(u.id).slice(0, 8),
}));
console.log(JSON.stringify({ count: users.length, users }, null, 2));

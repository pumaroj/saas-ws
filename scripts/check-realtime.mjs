import { createRequire } from "module";
import { readFileSync } from "fs";
import { resolve } from "path";

const require = createRequire(
  resolve("d:/saas-whatsapp/packages/database/package.json"),
);
const postgres = require("postgres");

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}
function encodeDbUrl(raw) {
  try {
    // eslint-disable-next-line no-new
    new URL(raw);
    return raw;
  } catch {
    const m = raw.match(/^(postgres(?:ql)?:\/\/)([^:]+):(.+)@([^/]+)(\/.*)?$/);
    if (!m) return raw;
    return `${m[1]}${m[2]}:${encodeURIComponent(m[3])}@${m[4]}${m[5] || ""}`;
  }
}

const sql = postgres(encodeDbUrl(env("DIRECT_URL") || env("DATABASE_URL")), {
  ssl: "require",
  max: 1,
});

const pubs = await sql`select pubname from pg_publication`;
console.log("PUBLICATIONS", pubs);

const tables = await sql`
  select schemaname, tablename
  from pg_publication_tables
  where pubname = 'supabase_realtime'
  order by tablename
`;
console.log("REALTIME_TABLES", tables);

const ri = await sql`
  select c.relname, c.relreplident
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname in ('messages', 'conversations')
`;
console.log("REPLICA_IDENTITY", ri); // f = full

await sql.end({ timeout: 5 });

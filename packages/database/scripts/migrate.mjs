import { config as loadEnv } from "dotenv";
import { readdirSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
loadEnv({ path: resolve(root, ".env.local") });
loadEnv({ path: resolve(root, ".env") });

function encodeDatabaseUrl(raw) {
  const match = raw.match(/^(postgres(?:ql)?:\/\/)([^:/?#]+):([^@]+)@(.+)$/i);
  if (!match) return raw;
  const [, protocol, user, password, rest] = match;
  const decodeSafe = (v) => {
    try {
      return decodeURIComponent(v);
    } catch {
      return v;
    }
  };
  let pass = decodeSafe(password);
  if (pass.startsWith("[") && pass.endsWith("]")) {
    pass = pass.slice(1, -1);
  }
  return `${protocol}${encodeURIComponent(decodeSafe(user))}:${encodeURIComponent(pass)}@${rest}`;
}

const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("Missing DIRECT_URL / DATABASE_URL");
  process.exit(1);
}

const drizzleDir = resolve(dirname(fileURLToPath(import.meta.url)), "../drizzle");
const files = readdirSync(drizzleDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const client = postgres(encodeDatabaseUrl(url), { prepare: false, max: 1 });
try {
  await client`
    CREATE TABLE IF NOT EXISTS "_bc_migrations" (
      "id" text PRIMARY KEY,
      "applied_at" timestamptz DEFAULT now() NOT NULL
    )
  `;

  for (const file of files) {
    const already = await client`
      SELECT 1 FROM "_bc_migrations" WHERE id = ${file} LIMIT 1
    `;
    if (already.length) {
      console.log(`skip ${file}`);
      continue;
    }
    const sqlText = readFileSync(resolve(drizzleDir, file), "utf8");
    await client.unsafe(sqlText);
    await client`INSERT INTO "_bc_migrations" (id) VALUES (${file})`;
    console.log(`applied ${file}`);
  }
  console.log("Migrations OK");
} catch (err) {
  console.error("Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
} finally {
  await client.end({ timeout: 5 });
}

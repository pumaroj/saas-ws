import { createRequire } from "module";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(resolve(root, "packages/database/package.json"));
const postgres = require("postgres");

const envText = readFileSync(resolve(root, ".env.local"), "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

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
  if (pass.startsWith("[") && pass.endsWith("]")) pass = pass.slice(1, -1);
  return `${protocol}${encodeURIComponent(decodeSafe(user))}:${encodeURIComponent(pass)}@${rest}`;
}

const url = env("DIRECT_URL") || env("DATABASE_URL");
const sqlText = readFileSync(
  resolve(root, "packages/database/drizzle/0021_message_media_storage_select.sql"),
  "utf8",
);
const client = postgres(encodeDatabaseUrl(url), { prepare: false, max: 1 });
try {
  await client.unsafe(sqlText);
  await client`
    INSERT INTO "_bc_migrations" (id) VALUES ('0021_message_media_storage_select.sql')
    ON CONFLICT (id) DO NOTHING
  `;
  console.log("applied 0021_message_media_storage_select.sql");
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
} finally {
  await client.end({ timeout: 5 });
}

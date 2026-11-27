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

// Encode password if raw URL breaks on special chars
function encodeDbUrl(raw) {
  try {
    // already valid?
    // eslint-disable-next-line no-new
    new URL(raw);
    return raw;
  } catch {
    const m = raw.match(
      /^(postgres(?:ql)?:\/\/)([^:]+):(.+)@([^/]+)(\/.*)?$/,
    );
    if (!m) return raw;
    return `${m[1]}${m[2]}:${encodeURIComponent(m[3])}@${m[4]}${m[5] || ""}`;
  }
}

const url = encodeDbUrl(env("DIRECT_URL") || env("DATABASE_URL"));
const sqlFile = readFileSync(
  "d:/saas-whatsapp/packages/database/drizzle/0020_realtime_inbox.sql",
  "utf8",
);

const sql = postgres(url, { ssl: "require", max: 1 });
try {
  await sql.unsafe(sqlFile);
  console.log("APPLIED_0020_OK");
} catch (e) {
  console.error("APPLY_FAIL", e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}

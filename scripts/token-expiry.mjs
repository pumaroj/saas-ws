import { readFileSync } from "fs";

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const token = env("META_TEST_ACCESS_TOKEN");
const ver = env("META_GRAPH_API_VERSION") || "v21.0";
const appId = env("META_APP_ID");
const appSecret = env("META_APP_SECRET");

const dbg = await fetch(
  `https://graph.facebook.com/${ver}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(appId + "|" + appSecret)}`,
);
const d = (await dbg.json()).data || {};
const now = Math.floor(Date.now() / 1000);
const exp = d.expires_at || 0;
const sec = exp - now;

console.log(
  JSON.stringify(
    {
      is_valid: d.is_valid,
      expires_at_iso: exp ? new Date(exp * 1000).toISOString() : null,
      expires_at_local_hint: exp
        ? new Date(exp * 1000).toString()
        : null,
      now_iso: new Date().toISOString(),
      hours_left: Math.round((sec / 3600) * 10) / 10,
      approx_hours: Math.round(sec / 3600),
    },
    null,
    2,
  ),
);

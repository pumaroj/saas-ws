import { createHmac } from "crypto";
import { readFileSync } from "fs";

const envText = readFileSync("d:/saas-whatsapp/.env.local", "utf8");
function env(key) {
  const line = envText.split(/\r?\n/).find((l) => l.startsWith(key + "="));
  if (!line) return "";
  return line.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
}

const phoneNumberId = env("META_TEST_PHONE_NUMBER_ID") || "1436887292854156";
const secret = env("META_APP_SECRET");
const from = "393514580192";

const payload = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: env("META_TEST_WABA_ID") || "0",
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: {
              display_phone_number: "15551797981",
              phone_number_id: phoneNumberId,
            },
            contacts: [{ profile: { name: "Test" }, wa_id: from }],
            messages: [
              {
                from,
                id: `wamid.SIM_${Date.now()}`,
                timestamp: String(Math.floor(Date.now() / 1000)),
                type: "text",
                text: { body: "Hola desde simulación inbound" },
              },
            ],
          },
        },
      ],
    },
  ],
};

const body = JSON.stringify(payload);
const headers = { "Content-Type": "application/json" };
if (secret) {
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  headers["X-Hub-Signature-256"] = `sha256=${sig}`;
}

const res = await fetch("http://127.0.0.1:4000/api/v1/webhooks/whatsapp", {
  method: "POST",
  headers,
  body,
});
const text = await res.text();
console.log("STATUS", res.status);
console.log("BODY", text);
console.log("PHONE", phoneNumberId);

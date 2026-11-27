import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createDb, webhookEvents } from "@nucleoflow/database";
import { isValidMetaSignature } from "@/lib/meta/signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function metaExternalEventId(
  payload: Record<string, unknown>,
  raw: Buffer,
): string {
  const entry = Array.isArray(payload.entry) ? payload.entry : [];
  const parts: string[] = [];
  for (const item of entry) {
    if (!item || typeof item !== "object") continue;
    const e = item as Record<string, unknown>;
    if (e.id != null) parts.push(String(e.id));
    const changes = Array.isArray(e.changes) ? e.changes : [];
    for (const ch of changes) {
      if (!ch || typeof ch !== "object") continue;
      const value = (ch as Record<string, unknown>).value as
        | Record<string, unknown>
        | undefined;
      const messages = Array.isArray(value?.messages) ? value.messages : [];
      for (const m of messages) {
        if (m && typeof m === "object" && (m as { id?: string }).id) {
          parts.push(String((m as { id: string }).id));
        }
      }
      const statuses = Array.isArray(value?.statuses) ? value.statuses : [];
      for (const s of statuses) {
        if (s && typeof s === "object" && (s as { id?: string }).id) {
          parts.push(`st:${String((s as { id: string }).id)}`);
        }
      }
    }
  }
  if (parts.length) return `meta:${parts.join("|")}`.slice(0, 500);
  const hash = createHash("sha256").update(raw).digest("hex").slice(0, 40);
  return `meta:hash:${hash}`;
}

/** Meta webhook verification (hub.challenge). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const verify = process.env.META_WEBHOOK_VERIFY_TOKEN;

  if (!verify) {
    return NextResponse.json(
      { error: "verify_token_not_configured" },
      { status: 503 },
    );
  }

  if (mode === "subscribe" && token && challenge) {
    if (token === verify) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }
    return new NextResponse("Forbidden", { status: 403 });
  }

  return NextResponse.json(
    { error: "invalid_verification_request" },
    { status: 400 },
  );
}

/** Meta Cloud webhook ingest (same contract as apps/api). */
export async function POST(request: Request) {
  const raw = Buffer.from(await request.arrayBuffer());
  const signature = request.headers.get("x-hub-signature-256") ?? undefined;
  const appSecret = process.env.META_APP_SECRET;

  if (appSecret) {
    if (!isValidMetaSignature(raw, signature, appSecret)) {
      return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = raw.length ? (JSON.parse(raw.toString("utf8")) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return NextResponse.json({ received: true, skipped: "no_database" });
  }

  let webhookEventId: string | undefined;
  let duplicate = false;

  try {
    const db = createDb(databaseUrl);
    const externalEventId = metaExternalEventId(payload, raw);

    try {
      const inserted = await db
        .insert(webhookEvents)
        .values({
          provider: "meta_whatsapp",
          externalEventId,
          payload,
          status: "received",
          attempts: 0,
        })
        .returning({ id: webhookEvents.id });
      webhookEventId = inserted[0]?.id;
    } catch (err) {
      const text = err instanceof Error ? err.message.toLowerCase() : "";
      if (
        text.includes("unique") ||
        text.includes("duplicate") ||
        text.includes("23505")
      ) {
        duplicate = true;
      } else {
        throw err;
      }
    }

    if (!duplicate && webhookEventId) {
      const { ingestMetaWebhook } = await import(
        "../../../../../../../api/src/providers/meta/ingest"
      );
      try {
        const result = await ingestMetaWebhook({
          databaseUrl,
          payload,
          webhookEventId,
        });
        return NextResponse.json({
          received: true,
          ingested: result.ingested,
          statuses: result.statuses,
        });
      } catch {
        return NextResponse.json({ received: true, ingest_error: true });
      }
    }
  } catch {
    return NextResponse.json({ received: true, persist_error: true });
  }

  return NextResponse.json({ received: true, duplicate });
}

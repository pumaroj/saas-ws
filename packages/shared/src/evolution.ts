/**
 * Clean-room Evolution API helpers (ADR-005).
 * No copied Evolution source — public HTTP shapes only.
 */

export type EvolutionCredentials = {
  baseUrl: string;
  apiKey: string;
  instance: string;
};

export type InboundMessageType =
  | "text"
  | "image"
  | "audio"
  | "video"
  | "document"
  | "sticker"
  | "other";

export type NormalizedInboundMessage = {
  externalMessageId: string | null;
  phoneE164: string;
  displayName: string | null;
  body: string;
  fromMe: boolean;
  /** Default text when omitted (Evolution path). */
  messageType?: InboundMessageType;
  /** Meta Graph media id (Cloud inbound). */
  mediaId?: string | null;
  mimeType?: string | null;
  fileName?: string | null;
};

/** Strip to digits; ensure leading + for E.164-ish storage. */
export function jidToPhoneE164(jid: string): string | null {
  const user = jid.split("@")[0] ?? "";
  const digits = user.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `+${digits}`;
}

export function normalizePhoneForEvolution(phoneE164: string): string {
  return phoneE164.replace(/\D/g, "");
}

function extractText(message: Record<string, unknown> | undefined): string | null {
  if (!message) return null;
  if (typeof message.conversation === "string") return message.conversation;
  const extended = message.extendedTextMessage as { text?: string } | undefined;
  if (extended?.text) return extended.text;
  const image = message.imageMessage as { caption?: string } | undefined;
  if (image?.caption) return image.caption;
  const video = message.videoMessage as { caption?: string } | undefined;
  if (video?.caption) return video.caption;
  if (message.imageMessage) return "[imagen]";
  if (message.audioMessage) return "[audio]";
  if (message.videoMessage) return "[video]";
  if (message.documentMessage) return "[documento]";
  if (message.stickerMessage) return "[sticker]";
  return null;
}

/**
 * Accept common Evolution webhook envelopes (v1/v2-ish).
 */
export function parseEvolutionInbound(payload: unknown): NormalizedInboundMessage[] {
  if (!payload || typeof payload !== "object") return [];
  const root = payload as Record<string, unknown>;
  const event = String(root.event ?? root.Event ?? "").toLowerCase();

  // Ignore non-message events when event is present
  if (event && !event.includes("message")) {
    return [];
  }

  const data = (root.data ?? root) as Record<string, unknown>;
  const candidates: Record<string, unknown>[] = [];

  if (Array.isArray(data.messages)) {
    for (const m of data.messages) {
      if (m && typeof m === "object") candidates.push(m as Record<string, unknown>);
    }
  } else if (data.key || data.message) {
    candidates.push(data);
  }

  const out: NormalizedInboundMessage[] = [];

  for (const item of candidates) {
    const key = item.key as Record<string, unknown> | undefined;
    const remoteJid = String(key?.remoteJid ?? item.remoteJid ?? "");
    if (!remoteJid || remoteJid.endsWith("@g.us")) continue; // skip groups v1

    const phone = jidToPhoneE164(remoteJid);
    if (!phone) continue;

    const fromMe = Boolean(key?.fromMe ?? item.fromMe);
    const body =
      extractText(item.message as Record<string, unknown> | undefined) ??
      (typeof item.conversation === "string" ? item.conversation : null);
    if (!body) continue;

    const id = key?.id != null ? String(key.id) : null;
    const pushName =
      typeof item.pushName === "string"
        ? item.pushName
        : typeof data.pushName === "string"
          ? data.pushName
          : null;

    out.push({
      externalMessageId: id,
      phoneE164: phone,
      displayName: pushName,
      body,
      fromMe,
    });
  }

  return out;
}

/** Pull WhatsApp / Evolution message id from send responses. */
export function extractProviderMessageId(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const root = raw as Record<string, unknown>;
  const key = root.key as Record<string, unknown> | undefined;
  if (key?.id != null) return String(key.id);
  if (root.messageId != null) return String(root.messageId);
  if (root.id != null && typeof root.id !== "object") return String(root.id);
  const data = root.data as Record<string, unknown> | undefined;
  const dataKey = data?.key as Record<string, unknown> | undefined;
  if (dataKey?.id != null) return String(dataKey.id);
  return null;
}

export async function evolutionSendText(
  creds: EvolutionCredentials,
  phoneE164: string,
  text: string,
): Promise<
  { ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }
> {
  const base = creds.baseUrl.replace(/\/+$/, "");
  const number = normalizePhoneForEvolution(phoneE164);
  const url = `${base}/message/sendText/${encodeURIComponent(creds.instance)}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: creds.apiKey,
      },
      body: JSON.stringify({ number, text }),
    });

    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error:
          typeof (raw as { message?: string }).message === "string"
            ? (raw as { message: string }).message
            : `Evolution HTTP ${res.status}`,
      };
    }
    return { ok: true, raw, messageId: extractProviderMessageId(raw) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Evolution request failed",
    };
  }
}

function mediaTypeFromMime(mime: string): "image" | "video" | "audio" | "document" {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "document";
}

/** Send media via public/signed URL (Evolution sendMedia). */
export async function evolutionSendMedia(
  creds: EvolutionCredentials,
  phoneE164: string,
  input: { mediaUrl: string; mimeType: string; fileName: string; caption?: string },
): Promise<
  { ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }
> {
  const base = creds.baseUrl.replace(/\/+$/, "");
  const number = normalizePhoneForEvolution(phoneE164);
  const url = `${base}/message/sendMedia/${encodeURIComponent(creds.instance)}`;
  const mediatype = mediaTypeFromMime(input.mimeType);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: creds.apiKey,
      },
      body: JSON.stringify({
        number,
        mediatype,
        media: input.mediaUrl,
        fileName: input.fileName,
        caption: input.caption ?? "",
      }),
    });

    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error:
          typeof (raw as { message?: string }).message === "string"
            ? (raw as { message: string }).message
            : `Evolution HTTP ${res.status}`,
      };
    }
    return { ok: true, raw, messageId: extractProviderMessageId(raw) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Evolution media failed",
    };
  }
}

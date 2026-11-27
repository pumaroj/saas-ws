/**
 * Clean-room Meta WhatsApp Cloud API helpers (ADR-005 default provider).
 * Public Graph HTTP shapes only — no third-party SDK required.
 */

import type {
  InboundMessageType,
  NormalizedInboundMessage,
} from "./evolution";

export type MetaCloudCredentials = {
  accessToken: string;
  phoneNumberId: string;
  /** Graph API version, e.g. v21.0 */
  apiVersion?: string;
};

export type MetaStatusUpdate = {
  waMessageId: string;
  status: "sent" | "delivered" | "read" | "failed";
  errors?: string;
};

function graphBase(version?: string): string {
  const v = version || process.env.META_GRAPH_API_VERSION || "v21.0";
  return `https://graph.facebook.com/${v}`;
}

/** Exchange Embedded Signup short-lived code for a business token. */
export async function metaExchangeEmbeddedCode(opts: {
  appId: string;
  appSecret: string;
  code: string;
  apiVersion?: string;
}): Promise<
  | { ok: true; accessToken: string; expiresIn: number | null }
  | { ok: false; error: string }
> {
  const url = new URL(
    `${graphBase(opts.apiVersion)}/oauth/access_token`,
  );
  url.searchParams.set("client_id", opts.appId);
  url.searchParams.set("client_secret", opts.appSecret);
  url.searchParams.set("code", opts.code);

  try {
    const res = await fetch(url.toString(), { method: "GET" });
    const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errObj = raw.error as { message?: string } | undefined;
      return {
        ok: false,
        error: errObj?.message ?? `Meta oauth HTTP ${res.status}`,
      };
    }
    const accessToken =
      typeof raw.access_token === "string" ? raw.access_token : null;
    if (!accessToken) {
      return { ok: false, error: "Meta oauth sin access_token." };
    }
    const expiresIn =
      typeof raw.expires_in === "number" ? raw.expires_in : null;
    return { ok: true, accessToken, expiresIn };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta oauth failed",
    };
  }
}

export type MetaPhoneNumberRow = {
  id: string;
  displayPhoneNumber: string | null;
  verifiedName: string | null;
};

/** List phone numbers on a WABA (needs business token). */
export async function metaListPhoneNumbers(opts: {
  accessToken: string;
  wabaId: string;
  apiVersion?: string;
}): Promise<
  { ok: true; phones: MetaPhoneNumberRow[] } | { ok: false; error: string }
> {
  const url =
    `${graphBase(opts.apiVersion)}/${encodeURIComponent(opts.wabaId)}/phone_numbers` +
    `?fields=id,display_phone_number,verified_name`;
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${opts.accessToken}` },
    });
    const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errObj = raw.error as { message?: string } | undefined;
      return {
        ok: false,
        error: errObj?.message ?? `Meta phones HTTP ${res.status}`,
      };
    }
    const data = Array.isArray(raw.data) ? raw.data : [];
    const phones: MetaPhoneNumberRow[] = [];
    for (const item of data) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      if (row.id == null) continue;
      phones.push({
        id: String(row.id),
        displayPhoneNumber:
          typeof row.display_phone_number === "string"
            ? row.display_phone_number
            : null,
        verifiedName:
          typeof row.verified_name === "string" ? row.verified_name : null,
      });
    }
    return { ok: true, phones };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta list phones failed",
    };
  }
}

function toE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `+${digits}`;
}

type ParsedInboundParts = {
  body: string;
  messageType: InboundMessageType;
  mediaId: string | null;
  mimeType: string | null;
  fileName: string | null;
};

function mediaFields(
  block: Record<string, unknown> | undefined,
): Pick<ParsedInboundParts, "mediaId" | "mimeType" | "fileName"> {
  if (!block) return { mediaId: null, mimeType: null, fileName: null };
  return {
    mediaId: block.id != null ? String(block.id) : null,
    mimeType: typeof block.mime_type === "string" ? block.mime_type : null,
    fileName: typeof block.filename === "string" ? block.filename : null,
  };
}

function extractInboundParts(
  msg: Record<string, unknown>,
): ParsedInboundParts | null {
  const type = String(msg.type ?? "");
  if (type === "text") {
    const text = msg.text as { body?: string } | undefined;
    const body = text?.body ?? null;
    if (!body) return null;
    return {
      body,
      messageType: "text",
      mediaId: null,
      mimeType: null,
      fileName: null,
    };
  }
  if (type === "button") {
    const button = msg.button as { text?: string } | undefined;
    return {
      body: button?.text ?? "[botón]",
      messageType: "other",
      mediaId: null,
      mimeType: null,
      fileName: null,
    };
  }
  if (type === "interactive") {
    const interactive = msg.interactive as Record<string, unknown> | undefined;
    const btn = interactive?.button_reply as { title?: string } | undefined;
    const list = interactive?.list_reply as { title?: string } | undefined;
    return {
      body: btn?.title ?? list?.title ?? "[interactive]",
      messageType: "other",
      mediaId: null,
      mimeType: null,
      fileName: null,
    };
  }
  if (type === "image") {
    const image = msg.image as Record<string, unknown> | undefined;
    const caption =
      typeof image?.caption === "string" ? image.caption : "[imagen]";
    return {
      body: caption,
      messageType: "image",
      ...mediaFields(image),
      fileName: mediaFields(image).fileName ?? "image.jpg",
    };
  }
  if (type === "audio") {
    const audio = msg.audio as Record<string, unknown> | undefined;
    return {
      body: "[audio]",
      messageType: "audio",
      ...mediaFields(audio),
      fileName: mediaFields(audio).fileName ?? "audio.ogg",
      mimeType: mediaFields(audio).mimeType ?? "audio/ogg",
    };
  }
  if (type === "video") {
    const video = msg.video as Record<string, unknown> | undefined;
    const caption =
      typeof video?.caption === "string" ? video.caption : "[video]";
    return {
      body: caption,
      messageType: "video",
      ...mediaFields(video),
      fileName: mediaFields(video).fileName ?? "video.mp4",
    };
  }
  if (type === "document") {
    const doc = msg.document as Record<string, unknown> | undefined;
    const caption =
      typeof doc?.caption === "string"
        ? doc.caption
        : typeof doc?.filename === "string"
          ? doc.filename
          : "[documento]";
    return {
      body: caption,
      messageType: "document",
      ...mediaFields(doc),
      fileName: mediaFields(doc).fileName ?? "document",
    };
  }
  if (type === "sticker") {
    const sticker = msg.sticker as Record<string, unknown> | undefined;
    return {
      body: "[sticker]",
      messageType: "sticker",
      ...mediaFields(sticker),
      fileName: "sticker.webp",
      mimeType: mediaFields(sticker).mimeType ?? "image/webp",
    };
  }
  if (type === "location") return {
    body: "[ubicación]",
    messageType: "other",
    mediaId: null,
    mimeType: null,
    fileName: null,
  };
  if (type === "contacts") return {
    body: "[contacto]",
    messageType: "other",
    mediaId: null,
    mimeType: null,
    fileName: null,
  };
  if (type === "reaction") return {
    body: "[reacción]",
    messageType: "other",
    mediaId: null,
    mimeType: null,
    fileName: null,
  };
  if (!type) return null;
  return {
    body: `[${type}]`,
    messageType: "other",
    mediaId: null,
    mimeType: null,
    fileName: null,
  };
}

/** Phone number id from a Cloud webhook payload (first change). */
export function extractMetaPhoneNumberId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const entry = (payload as { entry?: unknown[] }).entry;
  if (!Array.isArray(entry)) return null;
  for (const e of entry) {
    if (!e || typeof e !== "object") continue;
    const changes = (e as { changes?: unknown[] }).changes;
    if (!Array.isArray(changes)) continue;
    for (const ch of changes) {
      if (!ch || typeof ch !== "object") continue;
      const value = (ch as { value?: Record<string, unknown> }).value;
      const meta = value?.metadata as { phone_number_id?: string } | undefined;
      if (meta?.phone_number_id) return String(meta.phone_number_id);
    }
  }
  return null;
}

/**
 * Parse inbound customer messages from a Meta Cloud webhook body.
 */
export function parseMetaInbound(payload: unknown): NormalizedInboundMessage[] {
  if (!payload || typeof payload !== "object") return [];
  const entry = (payload as { entry?: unknown[] }).entry;
  if (!Array.isArray(entry)) return [];

  const out: NormalizedInboundMessage[] = [];

  for (const e of entry) {
    if (!e || typeof e !== "object") continue;
    const changes = (e as { changes?: unknown[] }).changes;
    if (!Array.isArray(changes)) continue;

    for (const ch of changes) {
      if (!ch || typeof ch !== "object") continue;
      const value = (ch as { value?: Record<string, unknown> }).value;
      if (!value) continue;

      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const nameByWa = new Map<string, string>();
      for (const c of contacts) {
        if (!c || typeof c !== "object") continue;
        const waId = String((c as { wa_id?: string }).wa_id ?? "");
        const profile = (c as { profile?: { name?: string } }).profile;
        if (waId && profile?.name) nameByWa.set(waId, profile.name);
      }

      const messages = Array.isArray(value.messages) ? value.messages : [];
      for (const raw of messages) {
        if (!raw || typeof raw !== "object") continue;
        const msg = raw as Record<string, unknown>;
        const from = String(msg.from ?? "");
        const phone = toE164(from);
        if (!phone) continue;
        const parts = extractInboundParts(msg);
        if (!parts) continue;
        out.push({
          externalMessageId: msg.id != null ? String(msg.id) : null,
          phoneE164: phone,
          displayName: nameByWa.get(from) ?? null,
          body: parts.body,
          fromMe: false,
          messageType: parts.messageType,
          mediaId: parts.mediaId,
          mimeType: parts.mimeType,
          fileName: parts.fileName,
        });
      }
    }
  }

  return out;
}

/**
 * Download inbound media from Meta Graph (media id → CDN bytes).
 * Token must be able to read the WABA media object.
 */
export async function metaDownloadMedia(opts: {
  accessToken: string;
  mediaId: string;
  apiVersion?: string;
  fileNameHint?: string | null;
}): Promise<
  | {
      ok: true;
      bytes: Uint8Array;
      mimeType: string;
      fileName: string;
    }
  | { ok: false; error: string }
> {
  const metaUrl = `${graphBase(opts.apiVersion)}/${encodeURIComponent(opts.mediaId)}`;
  try {
    const metaRes = await fetch(metaUrl, {
      headers: { Authorization: `Bearer ${opts.accessToken}` },
    });
    const metaJson = (await metaRes.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    if (!metaRes.ok) {
      const errObj = metaJson.error as { message?: string } | undefined;
      return {
        ok: false,
        error: errObj?.message ?? `Meta media meta HTTP ${metaRes.status}`,
      };
    }
    const cdnUrl = typeof metaJson.url === "string" ? metaJson.url : null;
    if (!cdnUrl) return { ok: false, error: "Meta media sin url." };
    const mimeType =
      typeof metaJson.mime_type === "string"
        ? metaJson.mime_type
        : "application/octet-stream";

    const binRes = await fetch(cdnUrl, {
      headers: { Authorization: `Bearer ${opts.accessToken}` },
    });
    if (!binRes.ok) {
      return { ok: false, error: `Meta media CDN HTTP ${binRes.status}` };
    }
    const ab = await binRes.arrayBuffer();
    const bytes = new Uint8Array(ab);
    const ext =
      mimeType === "image/jpeg"
        ? "jpg"
        : mimeType === "image/png"
          ? "png"
          : mimeType === "image/webp"
            ? "webp"
            : mimeType === "audio/ogg"
              ? "ogg"
              : mimeType === "audio/mpeg"
                ? "mp3"
                : mimeType === "video/mp4"
                  ? "mp4"
                  : mimeType === "application/pdf"
                    ? "pdf"
                    : "bin";
    const fileName =
      opts.fileNameHint?.trim() ||
      `wa-${opts.mediaId}.${ext}`;
    return { ok: true, bytes, mimeType, fileName };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta media download failed",
    };
  }
}

/** Delivery / read receipts from Meta webhook. */
export function parseMetaStatuses(payload: unknown): MetaStatusUpdate[] {
  if (!payload || typeof payload !== "object") return [];
  const entry = (payload as { entry?: unknown[] }).entry;
  if (!Array.isArray(entry)) return [];

  const out: MetaStatusUpdate[] = [];
  for (const e of entry) {
    if (!e || typeof e !== "object") continue;
    const changes = (e as { changes?: unknown[] }).changes;
    if (!Array.isArray(changes)) continue;
    for (const ch of changes) {
      if (!ch || typeof ch !== "object") continue;
      const value = (ch as { value?: Record<string, unknown> }).value;
      const statuses = Array.isArray(value?.statuses) ? value.statuses : [];
      for (const s of statuses) {
        if (!s || typeof s !== "object") continue;
        const row = s as Record<string, unknown>;
        const id = row.id != null ? String(row.id) : null;
        const statusRaw = String(row.status ?? "");
        if (!id) continue;
        let status: MetaStatusUpdate["status"] | null = null;
        if (statusRaw === "sent") status = "sent";
        else if (statusRaw === "delivered") status = "delivered";
        else if (statusRaw === "read") status = "read";
        else if (statusRaw === "failed") status = "failed";
        if (!status) continue;
        const errors = Array.isArray(row.errors)
          ? JSON.stringify(row.errors).slice(0, 500)
          : undefined;
        out.push({ waMessageId: id, status, errors });
      }
    }
  }
  return out;
}

export function extractMetaMessageId(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const messages = (raw as { messages?: unknown[] }).messages;
  if (Array.isArray(messages) && messages[0] && typeof messages[0] === "object") {
    const id = (messages[0] as { id?: string }).id;
    if (id) return String(id);
  }
  return null;
}

async function graphPost(
  creds: MetaCloudCredentials,
  body: Record<string, unknown>,
): Promise<{ ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }> {
  const url = `${graphBase(creds.apiVersion)}/${encodeURIComponent(creds.phoneNumberId)}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
    });
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errObj = (raw as { error?: { message?: string } }).error;
      return {
        ok: false,
        error: errObj?.message ?? `Meta Graph HTTP ${res.status}`,
      };
    }
    return { ok: true, raw, messageId: extractMetaMessageId(raw) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta Graph request failed",
    };
  }
}

export async function metaSendText(
  creds: MetaCloudCredentials,
  phoneE164: string,
  text: string,
): Promise<{ ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }> {
  const to = phoneE164.replace(/\D/g, "");
  if (!to) return { ok: false, error: "Teléfono inválido." };
  return graphPost(creds, {
    to,
    type: "text",
    text: { preview_url: false, body: text },
  });
}

export type MetaMediaKind = "image" | "audio" | "video" | "document";

export function metaMediaKindFromMime(mime: string): MetaMediaKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  return "document";
}

/** Upload binary to Graph; returns media id (valid ~30 days). */
export async function metaUploadMedia(
  creds: MetaCloudCredentials,
  input: {
    bytes: ArrayBuffer | Uint8Array | Buffer;
    mimeType: string;
    fileName: string;
  },
): Promise<{ ok: true; mediaId: string } | { ok: false; error: string }> {
  const url = `${graphBase(creds.apiVersion)}/${encodeURIComponent(creds.phoneNumberId)}/media`;
  try {
    const blob = new Blob([input.bytes as BlobPart], { type: input.mimeType });
    const form = new FormData();
    form.append("messaging_product", "whatsapp");
    form.append("type", input.mimeType);
    form.append("file", blob, input.fileName);

    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${creds.accessToken}` },
      body: form,
    });
    const raw = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const errObj = raw.error as { message?: string } | undefined;
      return {
        ok: false,
        error: errObj?.message ?? `Meta upload HTTP ${res.status}`,
      };
    }
    const id = raw.id != null ? String(raw.id) : null;
    if (!id) return { ok: false, error: "Meta upload sin media id." };
    return { ok: true, mediaId: id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta upload failed",
    };
  }
}

/**
 * Send media by uploaded id (preferred) or public/signed link.
 * When `bytes` is provided, uploads first then sends by id.
 */
export async function metaSendMedia(
  creds: MetaCloudCredentials,
  phoneE164: string,
  input: {
    mimeType: string;
    fileName?: string;
    caption?: string;
    mediaId?: string;
    link?: string;
    bytes?: ArrayBuffer | Uint8Array | Buffer;
  },
): Promise<{ ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }> {
  const to = phoneE164.replace(/\D/g, "");
  if (!to) return { ok: false, error: "Teléfono inválido." };

  let mediaId = input.mediaId ?? null;
  if (!mediaId && input.bytes) {
    const up = await metaUploadMedia(creds, {
      bytes: input.bytes,
      mimeType: input.mimeType,
      fileName: input.fileName || "file",
    });
    if (!up.ok) return up;
    mediaId = up.mediaId;
  }

  if (!mediaId && !input.link) {
    return { ok: false, error: "Falta media id, link o bytes." };
  }

  const kind = metaMediaKindFromMime(input.mimeType);
  const payload: Record<string, unknown> = {};
  if (mediaId) payload.id = mediaId;
  else payload.link = input.link;

  if (input.caption && (kind === "image" || kind === "video" || kind === "document")) {
    payload.caption = input.caption;
  }
  if (kind === "document" && input.fileName) {
    payload.filename = input.fileName;
  }

  return graphPost(creds, {
    to,
    type: kind,
    [kind]: payload,
  });
}

/** Fetch a URL and send as Meta media (upload → send by id). */
export async function metaSendMediaFromUrl(
  creds: MetaCloudCredentials,
  phoneE164: string,
  input: {
    mediaUrl: string;
    mimeType: string;
    fileName: string;
    caption?: string;
  },
): Promise<{ ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }> {
  try {
    const res = await fetch(input.mediaUrl);
    if (!res.ok) {
      return { ok: false, error: `No se pudo descargar media (${res.status}).` };
    }
    const bytes = await res.arrayBuffer();
    return metaSendMedia(creds, phoneE164, {
      bytes,
      mimeType: input.mimeType,
      fileName: input.fileName,
      caption: input.caption,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta media from URL failed",
    };
  }
}

/** Send an approved WhatsApp template (required outside 24h window). */
export async function metaSendTemplate(
  creds: MetaCloudCredentials,
  phoneE164: string,
  input: {
    name: string;
    language: string;
    /** Body params for {{1}}, {{2}}, … */
    bodyParams?: string[];
  },
): Promise<{ ok: true; raw: unknown; messageId: string | null } | { ok: false; error: string }> {
  const to = phoneE164.replace(/\D/g, "");
  if (!to) return { ok: false, error: "Teléfono inválido." };

  const components: Record<string, unknown>[] = [];
  if (input.bodyParams?.length) {
    components.push({
      type: "body",
      parameters: input.bodyParams.map((text) => ({ type: "text", text })),
    });
  }

  return graphPost(creds, {
    to,
    type: "template",
    template: {
      name: input.name,
      language: { code: input.language },
      ...(components.length ? { components } : {}),
    },
  });
}

export type MetaListedTemplate = {
  metaTemplateId: string;
  name: string;
  language: string;
  category: string;
  status: string;
  body: string;
};

function mapMetaTemplateStatus(status: string): string {
  const s = status.toUpperCase();
  if (s === "APPROVED") return "approved";
  if (s === "PENDING" || s === "IN_APPEAL" || s === "PENDING_DELETION") {
    return "pending";
  }
  if (s === "REJECTED" || s === "DISABLED" || s === "PAUSED") return "rejected";
  return status.toLowerCase() || "draft";
}

function bodyFromComponents(components: unknown): string {
  if (!Array.isArray(components)) return "";
  const parts: string[] = [];
  for (const c of components) {
    if (!c || typeof c !== "object") continue;
    const row = c as { type?: string; text?: string; format?: string };
    const type = String(row.type ?? "").toUpperCase();
    if (type === "HEADER" && row.text) {
      parts.push(row.text);
    } else if (type === "BODY" && row.text) {
      parts.push(row.text);
    } else if (type === "FOOTER" && row.text) {
      parts.push(row.text);
    }
  }
  return parts.join("\n\n").trim();
}

/**
 * List message templates for a WABA.
 * GET /{waba-id}/message_templates
 */
export async function metaListTemplates(opts: {
  accessToken: string;
  wabaId: string;
  apiVersion?: string;
  limit?: number;
}): Promise<
  { ok: true; templates: MetaListedTemplate[] } | { ok: false; error: string }
> {
  const limit = opts.limit ?? 100;
  const templates: MetaListedTemplate[] = [];
  let url: string | null =
    `${graphBase(opts.apiVersion)}/${encodeURIComponent(opts.wabaId)}/message_templates` +
    `?limit=${limit}&fields=id,name,language,status,category,components`;

  try {
    let pages = 0;
    while (url && pages < 10) {
      pages += 1;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${opts.accessToken}` },
      });
      const raw = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (!res.ok) {
        const errObj = raw.error as { message?: string } | undefined;
        return {
          ok: false,
          error: errObj?.message ?? `Meta Graph HTTP ${res.status}`,
        };
      }

      const data = Array.isArray(raw.data) ? raw.data : [];
      for (const item of data) {
        if (!item || typeof item !== "object") continue;
        const t = item as Record<string, unknown>;
        const name = String(t.name ?? "").trim();
        if (!name) continue;
        const body =
          bodyFromComponents(t.components) || `[template:${name}]`;
        templates.push({
          metaTemplateId: t.id != null ? String(t.id) : "",
          name,
          language: String(t.language ?? "en_US"),
          category: String(t.category ?? "UTILITY").toUpperCase(),
          status: mapMetaTemplateStatus(String(t.status ?? "PENDING")),
          body,
        });
      }

      const paging = raw.paging as { next?: string } | undefined;
      url = paging?.next ?? null;
    }

    return { ok: true, templates };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Meta list templates failed",
    };
  }
}

/** Extract {{1}}…{{n}} placeholders from a template body for UI fill. */
export function extractTemplatePlaceholders(body: string): number[] {
  const found = new Set<number>();
  const re = /\{\{(\d+)\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    found.add(Number(m[1]));
  }
  return [...found].sort((a, b) => a - b);
}

export function fillTemplateBody(
  body: string,
  params: Record<number, string> | string[],
): string {
  if (Array.isArray(params)) {
    return body.replace(/\{\{(\d+)\}\}/g, (_, n) => {
      const i = Number(n) - 1;
      return params[i] ?? `{{${n}}}`;
    });
  }
  return body.replace(/\{\{(\d+)\}\}/g, (_, n) => params[Number(n)] ?? `{{${n}}}`);
}

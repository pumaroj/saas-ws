"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { openSecret } from "@nucleoflow/database";
import {
  evolutionSendMedia,
  evolutionSendText,
  metaSendMediaFromUrl,
  metaSendTemplate,
  metaSendText,
} from "@nucleoflow/shared";

export type DeliverResult =
  | { ok: true; messageId: string | null; provider: string }
  | { ok: false; error: string };

type ChannelRef = { id: string; type: string; phone_number_id?: string | null };

async function loadCreds(channelId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("channel_credentials")
    .select(
      "provider_base_url, provider_instance, access_token_ciphertext",
    )
    .eq("channel_id", channelId)
    .maybeSingle();
  if (!data) return null;
  const raw = data.access_token_ciphertext;
  if (!raw) return data;
  try {
    return { ...data, access_token_ciphertext: openSecret(raw) };
  } catch (err) {
    const message = err instanceof Error ? err.message : "decrypt_failed";
    throw new Error(
      `${message} (reinicia npm run dev si acabas de añadir ENCRYPTION_KEY).`,
    );
  }
}

export async function deliverText(opts: {
  channel: ChannelRef;
  phoneE164: string;
  text: string;
}): Promise<DeliverResult> {
  const { channel, phoneE164, text } = opts;

  if (channel.type === "whatsapp_evolution") {
    const creds = await loadCreds(channel.id);
    if (
      !creds?.provider_base_url ||
      !creds.provider_instance ||
      !creds.access_token_ciphertext
    ) {
      return {
        ok: false,
        error: "Canal Evolution sin configurar (URL / instancia / API key).",
      };
    }
    const sent = await evolutionSendText(
      {
        baseUrl: creds.provider_base_url,
        apiKey: creds.access_token_ciphertext,
        instance: creds.provider_instance,
      },
      phoneE164,
      text,
    );
    if (!sent.ok) return { ok: false, error: `Evolution: ${sent.error}` };
    return { ok: true, messageId: sent.messageId, provider: "evolution" };
  }

  if (channel.type === "whatsapp_cloud") {
    const creds = await loadCreds(channel.id);
    const phoneNumberId = channel.phone_number_id;
    if (!creds?.access_token_ciphertext || !phoneNumberId) {
      return {
        ok: false,
        error:
          "Canal Meta Cloud sin access token o phone_number_id. Configúralo en Canales.",
      };
    }
    const sent = await metaSendText(
      {
        accessToken: creds.access_token_ciphertext,
        phoneNumberId,
        apiVersion: process.env.META_GRAPH_API_VERSION,
      },
      phoneE164,
      text,
    );
    if (!sent.ok) return { ok: false, error: `Meta: ${sent.error}` };
    return { ok: true, messageId: sent.messageId, provider: "meta_whatsapp" };
  }

  return { ok: false, error: `Tipo de canal no soportado: ${channel.type}` };
}

export async function deliverTemplate(opts: {
  channel: ChannelRef;
  phoneE164: string;
  name: string;
  language: string;
  bodyPreview: string;
  bodyParams?: string[];
}): Promise<DeliverResult> {
  const { channel, phoneE164 } = opts;

  if (channel.type === "whatsapp_cloud") {
    const creds = await loadCreds(channel.id);
    const phoneNumberId = channel.phone_number_id;
    if (!creds?.access_token_ciphertext || !phoneNumberId) {
      return {
        ok: false,
        error: "Canal Meta Cloud sin token / phone_number_id.",
      };
    }
    const sent = await metaSendTemplate(
      {
        accessToken: creds.access_token_ciphertext,
        phoneNumberId,
        apiVersion: process.env.META_GRAPH_API_VERSION,
      },
      phoneE164,
      {
        name: opts.name,
        language: opts.language,
        bodyParams: opts.bodyParams,
      },
    );
    if (!sent.ok) return { ok: false, error: `Meta: ${sent.error}` };
    return { ok: true, messageId: sent.messageId, provider: "meta_whatsapp" };
  }

  // Evolution / others: send filled body as plain text
  return deliverText({
    channel,
    phoneE164,
    text: opts.bodyPreview,
  });
}

export async function deliverMedia(opts: {
  channel: ChannelRef;
  phoneE164: string;
  mediaUrl: string;
  mimeType: string;
  fileName: string;
  caption?: string;
}): Promise<DeliverResult> {
  const { channel } = opts;

  if (channel.type === "whatsapp_evolution") {
    const creds = await loadCreds(channel.id);
    if (
      !creds?.provider_base_url ||
      !creds.provider_instance ||
      !creds.access_token_ciphertext
    ) {
      return { ok: false, error: "Canal Evolution sin configurar." };
    }
    const sent = await evolutionSendMedia(
      {
        baseUrl: creds.provider_base_url,
        apiKey: creds.access_token_ciphertext,
        instance: creds.provider_instance,
      },
      opts.phoneE164,
      {
        mediaUrl: opts.mediaUrl,
        mimeType: opts.mimeType,
        fileName: opts.fileName,
        caption: opts.caption,
      },
    );
    if (!sent.ok) return { ok: false, error: `Evolution: ${sent.error}` };
    return { ok: true, messageId: sent.messageId, provider: "evolution" };
  }

  if (channel.type === "whatsapp_cloud") {
    const creds = await loadCreds(channel.id);
    const phoneNumberId = channel.phone_number_id;
    if (!creds?.access_token_ciphertext || !phoneNumberId) {
      return {
        ok: false,
        error: "Canal Meta Cloud sin token / phone_number_id.",
      };
    }
    const sent = await metaSendMediaFromUrl(
      {
        accessToken: creds.access_token_ciphertext,
        phoneNumberId,
        apiVersion: process.env.META_GRAPH_API_VERSION,
      },
      opts.phoneE164,
      {
        mediaUrl: opts.mediaUrl,
        mimeType: opts.mimeType,
        fileName: opts.fileName,
        caption: opts.caption,
      },
    );
    if (!sent.ok) return { ok: false, error: `Meta: ${sent.error}` };
    return { ok: true, messageId: sent.messageId, provider: "meta_whatsapp" };
  }

  return { ok: false, error: `Tipo de canal no soportado: ${channel.type}` };
}

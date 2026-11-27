export const APP_NAME = "nucleoflow";
/** Human-facing brand (lowercase wordmark). */
export const APP_DISPLAY_NAME = "nucleoflow";
export const APP_VERSION = "0.1.0";

export const ROLES = ["owner", "admin", "agent", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const LOCALES = ["es", "it", "en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];

export const CONVERSATION_STATUSES = [
  "open",
  "pending",
  "resolved",
] as const;
export type ConversationStatus = (typeof CONVERSATION_STATUSES)[number];

/** WhatsApp / channel providers (ADR-005). Cloud = default. */
export const CHANNEL_TYPES = [
  "whatsapp_cloud",
  "whatsapp_evolution",
  "whatsapp_baileys",
] as const;
export type ChannelType = (typeof CHANNEL_TYPES)[number];

export const UNOFFICIAL_CHANNEL_TYPES = [
  "whatsapp_evolution",
  "whatsapp_baileys",
] as const satisfies readonly ChannelType[];

export function isUnofficialChannelType(type: string): boolean {
  return (UNOFFICIAL_CHANNEL_TYPES as readonly string[]).includes(type);
}

export {
  evolutionSendMedia,
  evolutionSendText,
  extractProviderMessageId,
  jidToPhoneE164,
  normalizePhoneForEvolution,
  parseEvolutionInbound,
  type EvolutionCredentials,
  type InboundMessageType,
  type NormalizedInboundMessage,
} from "./evolution.js";

export {
  extractMetaMessageId,
  extractMetaPhoneNumberId,
  extractTemplatePlaceholders,
  fillTemplateBody,
  metaDownloadMedia,
  metaExchangeEmbeddedCode,
  metaListPhoneNumbers,
  metaListTemplates,
  metaMediaKindFromMime,
  metaSendMedia,
  metaSendMediaFromUrl,
  metaSendTemplate,
  metaSendText,
  metaUploadMedia,
  parseMetaInbound,
  parseMetaStatuses,
  type MetaCloudCredentials,
  type MetaListedTemplate,
  type MetaMediaKind,
  type MetaPhoneNumberRow,
  type MetaStatusUpdate,
} from "./meta-cloud.js";


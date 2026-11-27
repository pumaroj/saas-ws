export type ActionResult =
  | { ok: true; secret?: string; id?: string }
  | { ok: false; error: string };

export type WebhookRow = {
  id: string;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
  lastStatus: number | null;
  lastError: string | null;
  lastDeliveredAt: string | null;
  createdAt: string;
  /** Masked — full secret only returned on create */
  secretPreview: string;
};

export const WEBHOOK_EVENT_OPTIONS = [
  { value: "message.inbound", label: "Mensaje entrante" },
  { value: "conversation.created", label: "Conversación creada" },
  { value: "conversation.status_changed", label: "Cambio de estado" },
] as const;

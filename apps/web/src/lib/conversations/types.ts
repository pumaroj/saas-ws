export type ConversationListItem = {
  id: string;
  status: string;
  assigneeId: string | null;
  teamId: string | null;
  teamName: string | null;
  unreadCount: number;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  csatPending: boolean;
  csatRating: number | null;
  /** SLA first-response breach (open/pending with unanswered inbound) */
  slaFirstResponseBreach: boolean;
  slaResolutionBreach: boolean;
  slaWaitingMinutes: number | null;
  contact: {
    id: string;
    displayName: string | null;
    phoneE164: string;
  };
};

export type MessageAttachmentItem = {
  id: string;
  fileName: string;
  mimeType: string;
  url: string | null;
};

export type MessageItem = {
  id: string;
  direction: string;
  body: string | null;
  status: string;
  isInternal: boolean;
  createdAt: string;
  type: string;
  attachments: MessageAttachmentItem[];
};

export type ConversationFilter =
  | "open"
  | "mine"
  | "unassigned"
  | "team"
  | "sla"
  | "resolved"
  | "all";

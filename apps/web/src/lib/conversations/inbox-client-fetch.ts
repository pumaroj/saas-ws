"use client";

import { fetchInboxSnapshotAction } from "@/lib/conversations/inbox-snapshot";
import type {
  ConversationListItem,
  MessageItem,
} from "@/lib/conversations/types";

/**
 * Inbox snapshot with signed media. Delegates to server action so attachments
 * always resolve (service-role Storage signing).
 */
export async function fetchInboxClient(
  _organizationId: string,
  conversationId: string | null,
): Promise<{
  conversations: ConversationListItem[];
  messages: MessageItem[];
}> {
  return fetchInboxSnapshotAction(conversationId);
}

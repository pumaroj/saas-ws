"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import type {
  ConversationListItem,
  MessageItem,
} from "@/lib/conversations/types";
import { listConversations, listMessages } from "@/lib/conversations/queries";

/**
 * Full inbox snapshot with signed media URLs (service role via listMessages).
 */
export async function fetchInboxSnapshotAction(
  conversationId: string | null,
): Promise<{
  conversations: ConversationListItem[];
  messages: MessageItem[];
}> {
  const org = await getCurrentOrg();
  if (!org) {
    return { conversations: [], messages: [] };
  }

  if (conversationId) {
    const supabase = await createClient();
    const { data: owned } = await supabase
      .from("conversations")
      .select("id")
      .eq("id", conversationId)
      .eq("organization_id", org.organizationId)
      .maybeSingle();
    if (!owned) {
      return {
        conversations: await listConversations(),
        messages: [],
      };
    }
  }

  const [conversations, messages] = await Promise.all([
    listConversations(),
    conversationId ? listMessages(conversationId) : Promise.resolve([]),
  ]);

  return { conversations, messages };
}

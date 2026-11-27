import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";
import type { ConversationListItem, MessageItem } from "./types";

export async function listConversations(): Promise<ConversationListItem[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("conversations")
    .select(
      `
      id,
      status,
      assignee_id,
      team_id,
      unread_count,
      last_message_at,
      last_message_preview,
      csat_pending,
      contacts ( id, display_name, phone_e164 ),
      teams ( name )
    `,
    )
    .eq("organization_id", org.organizationId)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  if (error || !data) return [];

  const ids = data.map((r) => r.id);
  const ratingByConv: Record<string, number> = {};
  if (ids.length) {
    const { data: ratings } = await supabase
      .from("csat_responses")
      .select("conversation_id, rating, created_at")
      .eq("organization_id", org.organizationId)
      .in("conversation_id", ids)
      .order("created_at", { ascending: false });
    for (const row of ratings ?? []) {
      if (ratingByConv[row.conversation_id] == null) {
        ratingByConv[row.conversation_id] = row.rating;
      }
    }
  }

  const { getSlaBreachesForConversations } = await import("@/lib/sla/actions");
  const { breaches } = await getSlaBreachesForConversations(ids);

  return data.map((row) => {
    const contactRaw = row.contacts as
      | { id: string; display_name: string | null; phone_e164: string }
      | { id: string; display_name: string | null; phone_e164: string }[]
      | null;
    const contact = Array.isArray(contactRaw) ? contactRaw[0] : contactRaw;
    const teamRaw = row.teams as
      | { name: string }
      | { name: string }[]
      | null;
    const team = Array.isArray(teamRaw) ? teamRaw[0] : teamRaw;
    const sla = breaches[row.id];

    return {
      id: row.id,
      status: row.status,
      assigneeId: row.assignee_id ?? null,
      teamId: row.team_id ?? null,
      teamName: team?.name ?? null,
      unreadCount: row.unread_count ?? 0,
      lastMessageAt: row.last_message_at,
      lastMessagePreview: row.last_message_preview,
      csatPending: Boolean(row.csat_pending),
      csatRating: ratingByConv[row.id] ?? null,
      slaFirstResponseBreach: Boolean(sla?.firstResponse),
      slaResolutionBreach: Boolean(sla?.resolution),
      slaWaitingMinutes: sla?.waitingMinutes ?? null,
      contact: {
        id: contact?.id ?? "",
        displayName: contact?.display_name ?? null,
        phoneE164: contact?.phone_e164 ?? "",
      },
    };
  });
}

export async function listMessages(conversationId: string): Promise<MessageItem[]> {
  const org = await getCurrentOrg();
  if (!org) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, direction, body, status, is_internal, type, created_at")
    .eq("organization_id", org.organizationId)
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error || !data) return [];

  const messageIds = data.map((m) => m.id);
  const attachmentsByMessage: Record<
    string,
    { id: string; file_name: string; mime_type: string; storage_path: string }[]
  > = {};

  let admin: ReturnType<typeof createAdminClient> | null = null;
  try {
    admin = createAdminClient();
  } catch {
    admin = null;
  }

  if (messageIds.length > 0) {
    // Prefer service role so media always shows even if attachment RLS is flaky.
    const attClient = admin ?? supabase;
    const { data: atts, error: attError } = await attClient
      .from("message_attachments")
      .select("id, message_id, file_name, mime_type, storage_path")
      .eq("organization_id", org.organizationId)
      .in("message_id", messageIds);

    if (!attError) {
      for (const a of atts ?? []) {
        const list = attachmentsByMessage[a.message_id] ?? [];
        list.push(a);
        attachmentsByMessage[a.message_id] = list;
      }
    }
  }

  const messages: MessageItem[] = [];
  for (const m of data) {
    const rawAtts = attachmentsByMessage[m.id] ?? [];
    const attachments = [];
    for (const a of rawAtts) {
      let url: string | null = null;
      if (admin) {
        const { data: signed } = await admin.storage
          .from("message-media")
          .createSignedUrl(a.storage_path, 60 * 60 * 24);
        url = signed?.signedUrl ?? null;
      }
      attachments.push({
        id: a.id,
        fileName: a.file_name,
        mimeType: a.mime_type,
        url,
      });
    }

    messages.push({
      id: m.id,
      direction: m.direction,
      body: m.body,
      status: m.status,
      isInternal: Boolean(m.is_internal),
      type: m.type ?? "text",
      createdAt: m.created_at,
      attachments,
    });
  }

  return messages;
}

export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

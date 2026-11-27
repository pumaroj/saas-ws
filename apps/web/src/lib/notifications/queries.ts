"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";

export type InboxNotification = {
  id: string;
  kind: "unread" | "unassigned" | "outbox";
  title: string;
  body: string;
  href: string;
  at: string | null;
};

export type InboxNotificationSummary = {
  unreadTotal: number;
  unreadConversations: number;
  unassignedOpen: number;
  failedOutbox: number;
  items: InboxNotification[];
};

export async function getUnreadConversationCount(): Promise<number> {
  const org = await getCurrentOrg();
  if (!org) return 0;
  const supabase = await createClient();
  const { data } = await supabase
    .from("conversations")
    .select("unread_count")
    .eq("organization_id", org.organizationId)
    .gt("unread_count", 0);
  return (data ?? []).reduce((sum, row) => sum + (row.unread_count ?? 0), 0);
}

export async function getInboxNotificationSummary(): Promise<InboxNotificationSummary> {
  const empty: InboxNotificationSummary = {
    unreadTotal: 0,
    unreadConversations: 0,
    unassignedOpen: 0,
    failedOutbox: 0,
    items: [],
  };

  const org = await getCurrentOrg();
  if (!org) return empty;

  const supabase = await createClient();
  const orgId = org.organizationId;

  const [unreadRows, unassigned, outbox, recentUnread] = await Promise.all([
    supabase
      .from("conversations")
      .select("unread_count")
      .eq("organization_id", orgId)
      .gt("unread_count", 0),
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .in("status", ["open", "pending"])
      .is("assignee_id", null),
    supabase
      .from("message_outbox")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .in("status", ["failed", "pending"]),
    supabase
      .from("conversations")
      .select(
        `
        id,
        unread_count,
        last_message_at,
        last_message_preview,
        contacts ( display_name, phone_e164 )
      `,
      )
      .eq("organization_id", orgId)
      .gt("unread_count", 0)
      .order("last_message_at", { ascending: false })
      .limit(8),
  ]);

  const unreadTotal = (unreadRows.data ?? []).reduce(
    (sum, row) => sum + (row.unread_count ?? 0),
    0,
  );
  const unreadConversations = unreadRows.data?.length ?? 0;
  const unassignedOpen = unassigned.count ?? 0;
  const failedOutbox = outbox.count ?? 0;

  const items: InboxNotification[] = [];

  for (const c of recentUnread.data ?? []) {
    const contactRaw = c.contacts as
      | { display_name: string | null; phone_e164: string }
      | { display_name: string | null; phone_e164: string }[]
      | null;
    const contact = Array.isArray(contactRaw) ? contactRaw[0] : contactRaw;
    const who =
      contact?.display_name?.trim() ||
      contact?.phone_e164 ||
      "Conversación";
    items.push({
      id: `unread:${c.id}`,
      kind: "unread",
      title: who,
      body:
        c.last_message_preview?.slice(0, 120) ||
        `${c.unread_count} mensaje(s) sin leer`,
      href: `/conversations?c=${c.id}`,
      at: c.last_message_at,
    });
  }

  if (unassignedOpen > 0) {
    items.unshift({
      id: "summary:unassigned",
      kind: "unassigned",
      title: "Sin asignar",
      body: `${unassignedOpen} conversación(es) abierta(s) sin agente`,
      href: "/conversations",
      at: null,
    });
  }

  if (failedOutbox > 0) {
    items.unshift({
      id: "summary:outbox",
      kind: "outbox",
      title: "Outbox",
      body: `${failedOutbox} envío(s) pendiente(s) o fallido(s)`,
      href: "/channels",
      at: null,
    });
  }

  return {
    unreadTotal,
    unreadConversations,
    unassignedOpen,
    failedOutbox,
    items: items.slice(0, 12),
  };
}

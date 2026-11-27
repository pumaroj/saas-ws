"use client";

import { fetchInboxSnapshotAction } from "@/lib/conversations/inbox-snapshot";
import type {
  ConversationListItem,
  MessageItem,
} from "@/lib/conversations/types";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useRef, useState } from "react";

type Handlers = {
  onSnapshot: (data: {
    conversations: ConversationListItem[];
    messages: MessageItem[];
  }) => void;
};

export type InboxRealtimeStatus =
  | "idle"
  | "connecting"
  | "live"
  | "error";

/**
 * Realtime inbox: postgres_changes + broadcast, then server snapshot (with media URLs).
 */
export function useInboxRealtime(
  organizationId: string | null | undefined,
  conversationId: string | null,
  handlers: Handlers,
): InboxRealtimeStatus {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;
  const conversationIdRef = useRef(conversationId);
  conversationIdRef.current = conversationId;
  const orgRef = useRef(organizationId);
  orgRef.current = organizationId;
  const inflightRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [status, setStatus] = useState<InboxRealtimeStatus>("idle");

  useEffect(() => {
    if (!organizationId) {
      setStatus("idle");
      return;
    }

    let cancelled = false;
    const supabase = createClient();
    setStatus("connecting");

    const pull = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(async () => {
        if (inflightRef.current || cancelled) return;
        if (!orgRef.current) return;
        inflightRef.current = true;
        try {
          const snap = await fetchInboxSnapshotAction(
            conversationIdRef.current,
          );
          if (!cancelled) handlersRef.current.onSnapshot(snap);
        } catch (err) {
          console.warn("[inbox-realtime] fetch failed", err);
        } finally {
          inflightRef.current = false;
        }
      }, 80);
    };

    // Hydrate media on mount / conversation change (SSR may be overwritten later).
    pull();

    let channel: ReturnType<typeof supabase.channel> | null = null;

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.access_token) {
        await supabase.realtime.setAuth(data.session.access_token);
      }
      if (cancelled) return;

      // Topic shared with API broadcast (notifyInbox)
      channel = supabase
        .channel(`inbox:${organizationId}`, {
          config: { broadcast: { self: true } },
        })
        .on(
          "broadcast",
          { event: "inbox_changed" },
          () => {
            pull();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "messages",
            filter: `organization_id=eq.${organizationId}`,
          },
          () => {
            pull();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "conversations",
            filter: `organization_id=eq.${organizationId}`,
          },
          () => {
            pull();
          },
        )
        .subscribe((subStatus, err) => {
          if (cancelled) return;
          if (subStatus === "SUBSCRIBED") setStatus("live");
          else if (
            subStatus === "CHANNEL_ERROR" ||
            subStatus === "TIMED_OUT" ||
            subStatus === "CLOSED"
          ) {
            setStatus("error");
            console.warn("[inbox-realtime]", subStatus, err);
          }
        });
    })();

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [organizationId, conversationId]);

  return status;
}

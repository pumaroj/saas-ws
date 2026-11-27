import { createClient } from "@supabase/supabase-js";

/**
 * Ping browser inbox subscribers after DB writes from the API
 * (Meta webhook ingest, etc.). Uses Realtime Broadcast.
 */
export async function notifyInboxChanged(organizationId: string): Promise<void> {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY;
  if (!url || !key || !organizationId) return;

  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const channel = supabase.channel(`inbox:${organizationId}`, {
      config: { broadcast: { ack: false } },
    });
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("broadcast_subscribe_timeout")), 2500);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(t);
          resolve();
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(t);
          reject(new Error(status));
        }
      });
    });
    await channel.send({
      type: "broadcast",
      event: "inbox_changed",
      payload: { organizationId, at: Date.now() },
    });
    await supabase.removeChannel(channel);
  } catch (err) {
    console.warn(
      "[notify-inbox]",
      err instanceof Error ? err.message : err,
    );
  }
}

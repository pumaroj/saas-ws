"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";

export type DayVolume = {
  date: string; // YYYY-MM-DD
  inbound: number;
  outbound: number;
};

export type InboxAnalytics = {
  open: number;
  pending: number;
  resolved: number;
  unassigned: number;
  unreadTotal: number;
  inbound7d: number;
  outbound7d: number;
  inbound30d: number;
  outbound30d: number;
  avgFirstResponseMinutes: number | null;
  frtSampleSize: number;
  volume14d: DayVolume[];
  failedOutbox: number;
  csatAvg: number | null;
  csatCount30d: number;
  csatDistribution: [number, number, number, number, number];
  slaEnabled: boolean;
  slaFirstResponseBreached: number;
  slaResolutionBreached: number;
  slaFirstResponseMinutes: number;
  slaResolutionMinutes: number;
};

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function emptyVolume(days: number): DayVolume[] {
  const out: DayVolume[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    out.push({ date: dayKey(d), inbound: 0, outbound: 0 });
  }
  return out;
}

export async function getInboxAnalytics(): Promise<InboxAnalytics | null> {
  const org = await getCurrentOrg();
  if (!org) return null;

  const supabase = await createClient();
  const orgId = org.organizationId;
  const now = Date.now();
  const d7 = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
  const d14 = new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString();
  const d30 = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [
    openRes,
    pendingRes,
    resolvedRes,
    unassignedRes,
    convUnread,
    inbound7,
    outbound7,
    inbound30,
    outbound30,
    msgs14,
    outboxFail,
    recentConvs,
    csatRows,
  ] = await Promise.all([
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "open"),
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "pending"),
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("status", "resolved"),
    supabase
      .from("conversations")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .in("status", ["open", "pending"])
      .is("assignee_id", null),
    supabase
      .from("conversations")
      .select("unread_count")
      .eq("organization_id", orgId)
      .gt("unread_count", 0),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("direction", "inbound")
      .eq("is_internal", false)
      .gte("created_at", d7),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("direction", "outbound")
      .eq("is_internal", false)
      .gte("created_at", d7),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("direction", "inbound")
      .eq("is_internal", false)
      .gte("created_at", d30),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .eq("direction", "outbound")
      .eq("is_internal", false)
      .gte("created_at", d30),
    supabase
      .from("messages")
      .select("direction, created_at")
      .eq("organization_id", orgId)
      .eq("is_internal", false)
      .gte("created_at", d14)
      .order("created_at", { ascending: true })
      .limit(5000),
    supabase
      .from("message_outbox")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", orgId)
      .in("status", ["failed", "pending"]),
    supabase
      .from("conversations")
      .select("id")
      .eq("organization_id", orgId)
      .gte("last_message_at", d30)
      .order("last_message_at", { ascending: false })
      .limit(80),
    supabase
      .from("csat_responses")
      .select("rating")
      .eq("organization_id", orgId)
      .gte("created_at", d30)
      .limit(2000),
  ]);

  const unreadTotal = (convUnread.data ?? []).reduce(
    (sum, row) => sum + (row.unread_count ?? 0),
    0,
  );

  const volume14d = emptyVolume(14);
  const byDay = new Map(volume14d.map((v) => [v.date, v]));
  for (const m of msgs14.data ?? []) {
    const key = String(m.created_at).slice(0, 10);
    const bucket = byDay.get(key);
    if (!bucket) continue;
    if (m.direction === "inbound") bucket.inbound += 1;
    else if (m.direction === "outbound") bucket.outbound += 1;
  }

  // First response time: first public inbound → first public outbound
  let avgFirstResponseMinutes: number | null = null;
  let frtSampleSize = 0;
  const convIds = (recentConvs.data ?? []).map((c) => c.id);
  if (convIds.length) {
    const { data: msgs } = await supabase
      .from("messages")
      .select("conversation_id, direction, created_at, is_internal")
      .eq("organization_id", orgId)
      .in("conversation_id", convIds)
      .eq("is_internal", false)
      .order("created_at", { ascending: true })
      .limit(4000);

    const firstIn = new Map<string, number>();
    const firstOut = new Map<string, number>();
    for (const m of msgs ?? []) {
      const ts = new Date(m.created_at).getTime();
      if (m.direction === "inbound" && !firstIn.has(m.conversation_id)) {
        firstIn.set(m.conversation_id, ts);
      }
      if (m.direction === "outbound" && !firstOut.has(m.conversation_id)) {
        // Only count outbound after we have an inbound (agent reply)
        const inTs = firstIn.get(m.conversation_id);
        if (inTs != null && ts >= inTs && !firstOut.has(m.conversation_id)) {
          firstOut.set(m.conversation_id, ts);
        }
      }
    }

    const deltas: number[] = [];
    for (const [id, inTs] of firstIn) {
      const outTs = firstOut.get(id);
      if (outTs == null) continue;
      const mins = (outTs - inTs) / 60_000;
      if (mins >= 0 && mins < 7 * 24 * 60) deltas.push(mins);
    }
    frtSampleSize = deltas.length;
    if (deltas.length) {
      avgFirstResponseMinutes =
        deltas.reduce((a, b) => a + b, 0) / deltas.length;
    }
  }

  const csatDistribution: [number, number, number, number, number] = [
    0, 0, 0, 0, 0,
  ];
  let csatSum = 0;
  for (const row of csatRows.data ?? []) {
    const r = Number(row.rating);
    if (r >= 1 && r <= 5) {
      csatDistribution[r - 1] += 1;
      csatSum += r;
    }
  }
  const csatCount30d = (csatRows.data ?? []).length;
  const csatAvg = csatCount30d ? csatSum / csatCount30d : null;

  const { getSlaAnalyticsSummary } = await import("@/lib/sla/actions");
  const sla = await getSlaAnalyticsSummary();

  return {
    open: openRes.count ?? 0,
    pending: pendingRes.count ?? 0,
    resolved: resolvedRes.count ?? 0,
    unassigned: unassignedRes.count ?? 0,
    unreadTotal,
    inbound7d: inbound7.count ?? 0,
    outbound7d: outbound7.count ?? 0,
    inbound30d: inbound30.count ?? 0,
    outbound30d: outbound30.count ?? 0,
    avgFirstResponseMinutes,
    frtSampleSize,
    volume14d,
    failedOutbox: outboxFail.count ?? 0,
    csatAvg,
    csatCount30d,
    csatDistribution,
    slaEnabled: Boolean(sla?.enabled),
    slaFirstResponseBreached: sla?.firstResponseBreached ?? 0,
    slaResolutionBreached: sla?.resolutionBreached ?? 0,
    slaFirstResponseMinutes: sla?.firstResponseMinutes ?? 30,
    slaResolutionMinutes: sla?.resolutionMinutes ?? 1440,
  };
}

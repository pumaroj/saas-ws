"use server";

import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type SlaSettings = {
  enabled: boolean;
  firstResponseMinutes: number;
  resolutionMinutes: number;
  timezone: string;
  businessHoursOnly: boolean;
};

const DEFAULTS: SlaSettings = {
  enabled: false,
  firstResponseMinutes: 30,
  resolutionMinutes: 1440,
  timezone: "Europe/Madrid",
  businessHoursOnly: false,
};

export async function getSlaSettings(): Promise<SlaSettings> {
  const org = await getCurrentOrg();
  if (!org) return DEFAULTS;

  const supabase = await createClient();
  const { data } = await supabase
    .from("sla_settings")
    .select(
      "enabled, first_response_minutes, resolution_minutes, timezone, business_hours_only",
    )
    .eq("organization_id", org.organizationId)
    .maybeSingle();

  if (!data) return DEFAULTS;

  return {
    enabled: Boolean(data.enabled),
    firstResponseMinutes: data.first_response_minutes ?? 30,
    resolutionMinutes: data.resolution_minutes ?? 1440,
    timezone: data.timezone ?? "Europe/Madrid",
    businessHoursOnly: Boolean(data.business_hours_only),
  };
}

export async function updateSlaSettingsAction(
  formData: FormData,
): Promise<ActionResult> {
  const org = await getCurrentOrg();
  if (!org) return { ok: false, error: "Sin organización." };
  if (org.role !== "owner" && org.role !== "admin") {
    return { ok: false, error: "Solo owner/admin." };
  }

  const enabled = formData.get("sla_enabled") === "on";
  const firstResponseMinutes = Math.max(
    1,
    Math.min(10080, Number(formData.get("first_response_minutes")) || 30),
  );
  const resolutionMinutes = Math.max(
    1,
    Math.min(43200, Number(formData.get("resolution_minutes")) || 1440),
  );
  const timezone =
    String(formData.get("timezone") ?? "").trim() || "Europe/Madrid";
  const businessHoursOnly = formData.get("business_hours_only") === "on";

  const supabase = await createClient();
  const { error } = await supabase.from("sla_settings").upsert(
    {
      organization_id: org.organizationId,
      enabled,
      first_response_minutes: firstResponseMinutes,
      resolution_minutes: resolutionMinutes,
      timezone,
      business_hours_only: businessHoursOnly,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/sla");
  revalidatePath("/analytics");
  revalidatePath("/conversations");
  return { ok: true };
}

export type SlaBreachMap = Record<
  string,
  { firstResponse: boolean; resolution: boolean; waitingMinutes: number | null }
>;

/**
 * For open/pending chats: breach if unanswered inbound older than FR threshold,
 * or conversation age older than resolution threshold.
 */
export async function getSlaBreachesForConversations(
  conversationIds: string[],
): Promise<{ settings: SlaSettings; breaches: SlaBreachMap }> {
  const settings = await getSlaSettings();
  const empty = { settings, breaches: {} as SlaBreachMap };
  if (!settings.enabled || conversationIds.length === 0) return empty;

  const org = await getCurrentOrg();
  if (!org) return empty;

  const supabase = await createClient();
  const { data: convs } = await supabase
    .from("conversations")
    .select("id, status, created_at")
    .eq("organization_id", org.organizationId)
    .in("id", conversationIds)
    .in("status", ["open", "pending"]);

  if (!convs?.length) return empty;

  const openIds = convs.map((c) => c.id);
  const { data: msgs } = await supabase
    .from("messages")
    .select("conversation_id, direction, created_at, is_internal")
    .eq("organization_id", org.organizationId)
    .in("conversation_id", openIds)
    .eq("is_internal", false)
    .order("created_at", { ascending: true })
    .limit(8000);

  const lastInboundUnanswered = new Map<string, number>();
  const lastOutbound = new Map<string, number>();

  for (const m of msgs ?? []) {
    const ts = new Date(m.created_at).getTime();
    if (m.direction === "outbound") {
      lastOutbound.set(m.conversation_id, ts);
      lastInboundUnanswered.delete(m.conversation_id);
    } else if (m.direction === "inbound") {
      const out = lastOutbound.get(m.conversation_id) ?? 0;
      if (ts >= out) {
        lastInboundUnanswered.set(m.conversation_id, ts);
      }
    }
  }

  const now = Date.now();
  const breaches: SlaBreachMap = {};

  for (const c of convs) {
    const waitingSince = lastInboundUnanswered.get(c.id);
    const waitingMinutes =
      waitingSince != null ? (now - waitingSince) / 60_000 : null;
    const ageMinutes =
      (now - new Date(c.created_at).getTime()) / 60_000;

    const firstResponse =
      waitingMinutes != null &&
      waitingMinutes > settings.firstResponseMinutes;
    const resolution = ageMinutes > settings.resolutionMinutes;

    if (firstResponse || resolution || waitingMinutes != null) {
      breaches[c.id] = {
        firstResponse,
        resolution,
        waitingMinutes:
          waitingMinutes != null ? Math.round(waitingMinutes) : null,
      };
    }
  }

  return { settings, breaches };
}

export async function getSlaAnalyticsSummary(): Promise<{
  enabled: boolean;
  firstResponseBreached: number;
  resolutionBreached: number;
  openTracked: number;
  firstResponseMinutes: number;
  resolutionMinutes: number;
} | null> {
  const org = await getCurrentOrg();
  if (!org) return null;

  const settings = await getSlaSettings();
  if (!settings.enabled) {
    return {
      enabled: false,
      firstResponseBreached: 0,
      resolutionBreached: 0,
      openTracked: 0,
      firstResponseMinutes: settings.firstResponseMinutes,
      resolutionMinutes: settings.resolutionMinutes,
    };
  }

  const supabase = await createClient();
  const { data: convs } = await supabase
    .from("conversations")
    .select("id")
    .eq("organization_id", org.organizationId)
    .in("status", ["open", "pending"])
    .limit(200);

  const ids = (convs ?? []).map((c) => c.id);
  const { breaches } = await getSlaBreachesForConversations(ids);

  let firstResponseBreached = 0;
  let resolutionBreached = 0;
  for (const b of Object.values(breaches)) {
    if (b.firstResponse) firstResponseBreached += 1;
    if (b.resolution) resolutionBreached += 1;
  }

  return {
    enabled: true,
    firstResponseBreached,
    resolutionBreached,
    openTracked: ids.length,
    firstResponseMinutes: settings.firstResponseMinutes,
    resolutionMinutes: settings.resolutionMinutes,
  };
}

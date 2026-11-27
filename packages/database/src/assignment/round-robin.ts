import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "../client.js";
import { assignmentSettings } from "../schema/assignment.js";
import { organizationMembers } from "../schema/organization-members.js";
import { conversations } from "../schema/messaging.js";
import { teamMembers } from "../schema/teams.js";

const ELIGIBLE_ROLES = ["owner", "admin", "agent"] as const;

async function listEligibleAgentIds(
  db: Database,
  organizationId: string,
  teamId?: string | null,
): Promise<string[]> {
  const rows = await db
    .select({ userId: organizationMembers.userId })
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.organizationId, organizationId),
        eq(organizationMembers.status, "active"),
        inArray(organizationMembers.role, [...ELIGIBLE_ROLES]),
      ),
    )
    .orderBy(asc(organizationMembers.userId));

  const all = rows.map((r) => r.userId);
  if (!teamId) return all;

  const members = await db
    .select({ userId: teamMembers.userId })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, teamId));
  const inTeam = new Set(members.map((m) => m.userId));
  const filtered = all.filter((id) => inTeam.has(id));
  return filtered.length ? filtered : all;
}

async function getOrCreateSettings(db: Database, organizationId: string) {
  const [existing] = await db
    .select()
    .from(assignmentSettings)
    .where(eq(assignmentSettings.organizationId, organizationId))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(assignmentSettings)
    .values({
      organizationId,
      mode: "manual",
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  const [again] = await db
    .select()
    .from(assignmentSettings)
    .where(eq(assignmentSettings.organizationId, organizationId))
    .limit(1);
  return again ?? null;
}

function nextAgentId(agentIds: string[], lastId: string | null): string | null {
  if (!agentIds.length) return null;
  if (!lastId) return agentIds[0] ?? null;
  const idx = agentIds.indexOf(lastId);
  if (idx < 0) return agentIds[0] ?? null;
  return agentIds[(idx + 1) % agentIds.length] ?? null;
}

/**
 * Assign conversation to next agent in round-robin.
 * @param force — ignore mode=manual (for explicit UI / automation action)
 */
export async function assignRoundRobin(
  db: Database,
  opts: {
    organizationId: string;
    conversationId: string;
    force?: boolean;
    onlyIfUnassigned?: boolean;
  },
): Promise<{ assigneeId: string | null; skipped?: string }> {
  const settings = await getOrCreateSettings(db, opts.organizationId);
  if (!settings) {
    return { assigneeId: null, skipped: "no_settings" };
  }

  if (!opts.force && settings.mode !== "round_robin") {
    return { assigneeId: null, skipped: "manual_mode" };
  }

  const [conv] = await db
    .select({
      id: conversations.id,
      assigneeId: conversations.assigneeId,
      teamId: conversations.teamId,
    })
    .from(conversations)
    .where(
      and(
        eq(conversations.id, opts.conversationId),
        eq(conversations.organizationId, opts.organizationId),
      ),
    )
    .limit(1);

  if (!conv) return { assigneeId: null, skipped: "not_found" };

  if (opts.onlyIfUnassigned !== false && conv.assigneeId) {
    return { assigneeId: conv.assigneeId, skipped: "already_assigned" };
  }

  const agents = await listEligibleAgentIds(
    db,
    opts.organizationId,
    conv.teamId,
  );
  const next = nextAgentId(agents, settings.lastAssigneeId);
  if (!next) return { assigneeId: null, skipped: "no_agents" };

  const now = new Date();
  const whereClause =
    opts.onlyIfUnassigned !== false
      ? and(
          eq(conversations.id, opts.conversationId),
          eq(conversations.organizationId, opts.organizationId),
          isNull(conversations.assigneeId),
        )
      : and(
          eq(conversations.id, opts.conversationId),
          eq(conversations.organizationId, opts.organizationId),
        );

  await db
    .update(conversations)
    .set({ assigneeId: next, updatedAt: now })
    .where(whereClause);

  await db
    .update(assignmentSettings)
    .set({ lastAssigneeId: next, updatedAt: now })
    .where(eq(assignmentSettings.organizationId, opts.organizationId));

  return { assigneeId: next };
}

/** Auto-assign on new conversation when org mode is round_robin. */
export async function maybeAutoAssignOnCreate(
  db: Database,
  organizationId: string,
  conversationId: string,
): Promise<void> {
  await assignRoundRobin(db, {
    organizationId,
    conversationId,
    force: false,
    onlyIfUnassigned: true,
  });
}

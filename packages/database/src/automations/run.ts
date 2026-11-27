import { and, eq } from "drizzle-orm";
import type { Database } from "../client.js";
import { assignRoundRobin } from "../assignment/round-robin.js";
import {
  automations,
  type AutomationAction,
  type AutomationCondition,
} from "../schema/automations.js";
import { conversations, messages } from "../schema/messaging.js";
import { conversationTags, tags } from "../schema/tags.js";
import { dispatchOrgWebhooks } from "../webhooks/dispatch.js";

export type AutomationEvent =
  | "message.inbound"
  | "conversation.created"
  | "conversation.status_changed";

export type AutomationContext = {
  organizationId: string;
  conversationId: string;
  event: AutomationEvent;
  messageBody?: string | null;
  status?: string | null;
};

function conditionsMatch(
  conditions: AutomationCondition[] | null | undefined,
  ctx: AutomationContext,
): boolean {
  const list = conditions?.length ? conditions : [{ type: "always" as const }];
  return list.every((c) => {
    switch (c.type) {
      case "always":
        return true;
      case "body_contains": {
        const needle = (c.value ?? "").toLowerCase().trim();
        if (!needle) return true;
        return (ctx.messageBody ?? "").toLowerCase().includes(needle);
      }
      case "status_is":
        return (ctx.status ?? "").toLowerCase() === (c.value ?? "").toLowerCase();
      default:
        return false;
    }
  });
}

async function applyAction(
  db: Database,
  action: AutomationAction,
  ctx: AutomationContext,
) {
  switch (action.type) {
    case "set_status": {
      const status = action.value || "pending";
      if (!["open", "pending", "resolved"].includes(status)) return;
      await db
        .update(conversations)
        .set({ status, updatedAt: new Date() })
        .where(
          and(
            eq(conversations.id, ctx.conversationId),
            eq(conversations.organizationId, ctx.organizationId),
          ),
        );
      break;
    }
    case "unassign": {
      await db
        .update(conversations)
        .set({ assigneeId: null, updatedAt: new Date() })
        .where(
          and(
            eq(conversations.id, ctx.conversationId),
            eq(conversations.organizationId, ctx.organizationId),
          ),
        );
      break;
    }
    case "assign_round_robin": {
      await assignRoundRobin(db, {
        organizationId: ctx.organizationId,
        conversationId: ctx.conversationId,
        force: true,
        onlyIfUnassigned: true,
      });
      break;
    }
    case "add_note": {
      const body = (action.value ?? "").trim();
      if (!body) return;
      await db.insert(messages).values({
        organizationId: ctx.organizationId,
        conversationId: ctx.conversationId,
        direction: "outbound",
        type: "text",
        body,
        status: "sent",
        visibility: "private",
        isInternal: true,
      });
      break;
    }
    case "add_tag": {
      const name = (action.value ?? "").trim().slice(0, 64);
      if (!name) return;
      const existing = await db
        .select()
        .from(tags)
        .where(
          and(
            eq(tags.organizationId, ctx.organizationId),
            eq(tags.name, name),
          ),
        )
        .limit(1);

      let tagId = existing[0]?.id;
      if (!tagId) {
        const [created] = await db
          .insert(tags)
          .values({
            organizationId: ctx.organizationId,
            name,
            color: "#25d366",
          })
          .returning();
        tagId = created.id;
      }

      await db
        .insert(conversationTags)
        .values({
          conversationId: ctx.conversationId,
          tagId,
        })
        .onConflictDoNothing();
      break;
    }
    default:
      break;
  }
}

export async function runAutomations(
  db: Database,
  ctx: AutomationContext,
): Promise<{ matched: number }> {
  const rules = await db
    .select()
    .from(automations)
    .where(
      and(
        eq(automations.organizationId, ctx.organizationId),
        eq(automations.event, ctx.event),
        eq(automations.enabled, true),
      ),
    );

  let matched = 0;
  for (const rule of rules) {
    const conditions = rule.conditions as AutomationCondition[];
    if (!conditionsMatch(conditions, ctx)) continue;
    matched += 1;
    const actions = (rule.actions as AutomationAction[]) ?? [];
    for (const action of actions) {
      await applyAction(db, action, ctx);
    }
  }

  // Outbound customer webhooks (same event bus)
  await dispatchOrgWebhooks(db, ctx);

  return { matched };
}

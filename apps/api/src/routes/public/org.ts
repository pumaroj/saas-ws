import type { FastifyPluginAsync } from "fastify";
import { and, desc, eq } from "drizzle-orm";
import {
  contacts,
  conversations,
  createDb,
  organizations,
} from "@nucleoflow/database";
import type { Env } from "../../env.js";
import { authenticateApiKey } from "../../lib/api-key-auth.js";

type Opts = { env: Env };

export const publicOrgRoutes: FastifyPluginAsync<Opts> = async (app, opts) => {
  const dbUrl = opts.env.DATABASE_URL;

  app.get("/org", async (req, reply) => {
    const auth = await authenticateApiKey(dbUrl, req, "read");
    if (!auth.ok) {
      return reply.code(auth.status).send({ error: auth.error });
    }

    const db = createDb(dbUrl!);
    const [org] = await db
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        locale: organizations.locale,
        timezone: organizations.timezone,
      })
      .from(organizations)
      .where(eq(organizations.id, auth.key.organizationId))
      .limit(1);

    if (!org) {
      return reply.code(404).send({ error: "org_not_found" });
    }

    return {
      organization: org,
      api_key: { id: auth.key.keyId, name: auth.key.name, scopes: auth.key.scopes },
    };
  });

  app.get("/contacts", async (req, reply) => {
    const auth = await authenticateApiKey(dbUrl, req, "read");
    if (!auth.ok) {
      return reply.code(auth.status).send({ error: auth.error });
    }

    const q = req.query as { limit?: string };
    const limit = Math.min(Math.max(Number(q.limit) || 50, 1), 200);

    const db = createDb(dbUrl!);
    const rows = await db
      .select({
        id: contacts.id,
        phone_e164: contacts.phoneE164,
        display_name: contacts.displayName,
        created_at: contacts.createdAt,
      })
      .from(contacts)
      .where(eq(contacts.organizationId, auth.key.organizationId))
      .orderBy(desc(contacts.createdAt))
      .limit(limit);

    return { data: rows, count: rows.length };
  });

  app.get("/conversations", async (req, reply) => {
    const auth = await authenticateApiKey(dbUrl, req, "read");
    if (!auth.ok) {
      return reply.code(auth.status).send({ error: auth.error });
    }

    const q = req.query as { limit?: string; status?: string };
    const limit = Math.min(Math.max(Number(q.limit) || 50, 1), 200);
    const status = q.status?.trim();

    const db = createDb(dbUrl!);
    const where = status
      ? and(
          eq(conversations.organizationId, auth.key.organizationId),
          eq(conversations.status, status),
        )
      : eq(conversations.organizationId, auth.key.organizationId);

    const rows = await db
      .select({
        id: conversations.id,
        status: conversations.status,
        assignee_id: conversations.assigneeId,
        contact_id: conversations.contactId,
        unread_count: conversations.unreadCount,
        last_message_at: conversations.lastMessageAt,
        last_message_preview: conversations.lastMessagePreview,
        created_at: conversations.createdAt,
      })
      .from(conversations)
      .where(where)
      .orderBy(desc(conversations.lastMessageAt))
      .limit(limit);

    return { data: rows, count: rows.length };
  });
};

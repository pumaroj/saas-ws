import {
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { channels } from "./channels.js";

/**
 * Raw webhook payloads for idempotency + replay / redrive.
 */
export const webhookEvents = pgTable("webhook_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").references(() => organizations.id, {
    onDelete: "set null",
  }),
  channelId: uuid("channel_id").references(() => channels.id, { onDelete: "set null" }),
  provider: varchar("provider", { length: 32 }).notNull().default("meta_whatsapp"),
  externalEventId: text("external_event_id"),
  payload: jsonb("payload").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("received"),
  errorMessage: text("error_message"),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

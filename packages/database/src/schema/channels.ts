import { pgTable, text, timestamp, unique, uuid, varchar } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

/**
 * Connected messaging channel (Cloud, Evolution BYO, Baileys bridge — ADR-005).
 */
export const channels = pgTable(
  "channels",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 32 }).notNull().default("whatsapp_cloud"),
    name: text("name").notNull(),
    status: varchar("status", { length: 32 }).notNull().default("draft"),
    phoneE164: varchar("phone_e164", { length: 32 }),
    phoneNumberId: varchar("phone_number_id", { length: 64 }),
    wabaId: varchar("waba_id", { length: 64 }),
    metaBusinessId: varchar("meta_business_id", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("channels_org_phone_number_id_uid").on(t.organizationId, t.phoneNumberId),
  ],
);

/**
 * Secrets for a channel. Never expose to the browser via RLS.
 * Access only with service role / API (DATABASE_URL).
 */
export const channelCredentials = pgTable("channel_credentials", {
  id: uuid("id").defaultRandom().primaryKey(),
  channelId: uuid("channel_id")
    .notNull()
    .unique()
    .references(() => channels.id, { onDelete: "cascade" }),
  accessTokenCiphertext: text("access_token_ciphertext"),
  providerBaseUrl: text("provider_base_url"),
  providerInstance: text("provider_instance"),
  webhookSecret: text("webhook_secret"),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

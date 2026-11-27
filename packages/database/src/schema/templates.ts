import { pgTable, text, timestamp, unique, uuid, varchar } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export const messageTemplates = pgTable(
  "message_templates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 128 }).notNull(),
    language: varchar("language", { length: 16 }).notNull().default("es"),
    category: varchar("category", { length: 32 }).notNull().default("UTILITY"),
    status: varchar("status", { length: 32 }).notNull().default("draft"),
    body: text("body").notNull(),
    metaTemplateId: varchar("meta_template_id", { length: 128 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("message_templates_org_name_lang_uid").on(
      t.organizationId,
      t.name,
      t.language,
    ),
  ],
);

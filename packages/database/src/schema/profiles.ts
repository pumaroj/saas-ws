import { pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";

/**
 * App profile row. `id` matches `auth.users.id` (Supabase Auth).
 */
export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(),
  displayName: text("display_name"),
  locale: varchar("locale", { length: 8 }).notNull().default("es"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

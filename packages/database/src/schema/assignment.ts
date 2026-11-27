import { pgTable, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";
import { profiles } from "./profiles.js";

export const assignmentSettings = pgTable("assignment_settings", {
  organizationId: uuid("organization_id")
    .primaryKey()
    .references(() => organizations.id, { onDelete: "cascade" }),
  mode: varchar("mode", { length: 32 }).notNull().default("manual"),
  lastAssigneeId: uuid("last_assignee_id").references(() => profiles.id, {
    onDelete: "set null",
  }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

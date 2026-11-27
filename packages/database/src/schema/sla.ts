import {
  boolean,
  integer,
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.js";

export type SlaHoursJson = Record<string, [string, string][]>;

export const slaSettings = pgTable("sla_settings", {
  organizationId: uuid("organization_id")
    .primaryKey()
    .references(() => organizations.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  firstResponseMinutes: integer("first_response_minutes").notNull().default(30),
  resolutionMinutes: integer("resolution_minutes").notNull().default(1440),
  timezone: varchar("timezone", { length: 64 }).notNull().default("Europe/Madrid"),
  businessHoursOnly: boolean("business_hours_only").notNull().default(false),
  hoursJson: jsonb("hours_json")
    .$type<SlaHoursJson>()
    .notNull()
    .default({
      "0": [],
      "1": [["09:00", "18:00"]],
      "2": [["09:00", "18:00"]],
      "3": [["09:00", "18:00"]],
      "4": [["09:00", "18:00"]],
      "5": [["09:00", "18:00"]],
      "6": [],
    }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

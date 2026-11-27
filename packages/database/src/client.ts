import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index.js";
import { encodeDatabaseUrl } from "./url.js";

export type Database = ReturnType<typeof createDb>;

/**
 * Server-side Drizzle client. Use DATABASE_URL (transaction pooler) for queries.
 * For migrations, drizzle-kit uses DIRECT_URL.
 */
export function createDb(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to create the database client");
  }

  const client = postgres(encodeDatabaseUrl(connectionString), {
    prepare: false, // required with PgBouncer transaction mode
    max: 10,
  });

  return drizzle(client, { schema });
}

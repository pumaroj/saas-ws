import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client for server-only writes.
 * Auth admin APIs require the legacy service_role JWT (eyJ…), not sb_secret_.
 */
export function createAdminClient(): SupabaseClient {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;

  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const secret = process.env.SUPABASE_SECRET_KEY?.trim();

  const key =
    serviceRole?.startsWith("eyJ")
      ? serviceRole
      : secret?.startsWith("eyJ")
        ? secret
        : undefined;

  if (!url) {
    throw new Error("Missing SUPABASE_URL");
  }

  if (!key) {
    throw new Error(
      "Missing legacy SUPABASE_SERVICE_ROLE_KEY (must start with eyJ). " +
        "Dashboard → Settings → API → Legacy API keys → service_role. " +
        "Do not use sb_secret_ for Auth admin.",
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

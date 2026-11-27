function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing env ${name}`);
  }
  return value;
}

/**
 * Browser-safe Supabase key.
 * Prefer legacy anon JWT (`eyJ…`) — more reliable for Auth than new sb_publishable_ in some projects.
 */
export function getSupabaseBrowserEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY;

  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL", url),
    key: required("NEXT_PUBLIC_SUPABASE_ANON_KEY or PUBLISHABLE_KEY", key),
  };
}

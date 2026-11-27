"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseBrowserEnv } from "./env";
import type { SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

/** Singleton browser client — required for stable Realtime channels. */
export function createClient() {
  if (browserClient) return browserClient;
  const { url, key } = getSupabaseBrowserEnv();
  browserClient = createBrowserClient(url, key);
  return browserClient;
}

import type { NextConfig } from "next";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

// Monorepo: load secrets from repo root (override empty keys from apps/web/.env.local).
// Preserve NODE_ENV — dotenv must not force `development` during `next build`
// (that triggers pages/_document Html errors on /404).
const nodeEnv = process.env.NODE_ENV;
loadEnv({ path: resolve(__dirname, "../../.env.local"), override: true });
loadEnv({ path: resolve(__dirname, "../../.env") });
if (nodeEnv !== undefined) {
  Reflect.set(process.env, "NODE_ENV", nodeEnv);
} else {
  Reflect.deleteProperty(process.env, "NODE_ENV");
}

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
// Prefer legacy anon JWT (eyJ…) for Auth reliability
const supabaseBrowserKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.SUPABASE_PUBLISHABLE_KEY ??
  "";

const nextConfig: NextConfig = {
  transpilePackages: ["@nucleoflow/shared", "@nucleoflow/database"],
  // Allow importing Meta ingest from apps/api (Vercel webhook route)
  experimental: {
    externalDir: true,
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseBrowserKey,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: supabaseBrowserKey,
  },
  webpack(config) {
    // NodeNext packages import with `.js` → resolve to `.ts` when transpiling source
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js", ".jsx"],
      ".mjs": [".mts", ".mjs"],
    };
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
};

export default nextConfig;

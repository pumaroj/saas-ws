import type { NextConfig } from "next";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

const nodeEnv = process.env.NODE_ENV;
loadEnv({ path: resolve(__dirname, "../../.env.local") });
loadEnv({ path: resolve(__dirname, "../../.env") });
if (nodeEnv !== undefined) {
  Reflect.set(process.env, "NODE_ENV", nodeEnv);
} else {
  Reflect.deleteProperty(process.env, "NODE_ENV");
}

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ?? process.env.APP_URL ?? "http://localhost:3000";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_URL: appUrl,
  },
};

export default nextConfig;

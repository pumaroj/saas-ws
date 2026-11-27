"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentOrg } from "@/lib/org/current";

/** Sign Storage paths for inbox media (service role). */
export async function signAttachmentUrlsAction(
  paths: string[],
): Promise<Record<string, string>> {
  const org = await getCurrentOrg();
  if (!org) return {};

  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return {};

  // Only allow paths under this org folder
  const allowed = unique.filter((p) => p.startsWith(`${org.organizationId}/`));
  if (allowed.length === 0) return {};

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return {};
  }

  const out: Record<string, string> = {};
  await Promise.all(
    allowed.map(async (path) => {
      const { data } = await admin.storage
        .from("message-media")
        .createSignedUrl(path, 60 * 60 * 24);
      if (data?.signedUrl) out[path] = data.signedUrl;
    }),
  );
  return out;
}

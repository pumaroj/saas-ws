import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TemplatesPanel } from "@/components/templates/TemplatesPanel";
import { getCurrentOrg } from "@/lib/org/current";
import { listTemplates } from "@/lib/templates/actions";
import { createClient } from "@/lib/supabase/server";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Plantillas | nucleoflow",
  description: "Plantillas WhatsApp",
};

export default async function TemplatesPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const supabase = await createClient();
  const [templates, cloud] = await Promise.all([
    listTemplates(),
    supabase
      .from("channels")
      .select("id")
      .eq("organization_id", org.organizationId)
      .eq("type", "whatsapp_cloud")
      .not("waba_id", "is", null)
      .limit(1)
      .maybeSingle(),
  ]);

  return (
    <div>
      <PageBreadcrumb pageTitle="Plantillas" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <TemplatesPanel
          templates={templates}
          canManage={org.role === "owner" || org.role === "admin"}
          hasCloudWaba={Boolean(cloud.data?.id)}
        />
      </div>
    </div>
  );
}

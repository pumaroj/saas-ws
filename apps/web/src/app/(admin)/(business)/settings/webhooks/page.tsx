import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { WebhooksPanel } from "@/components/settings/WebhooksPanel";
import { getCurrentOrg } from "@/lib/org/current";
import { listOrgWebhooks } from "@/lib/webhooks/actions";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Webhooks | nucleoflow",
  description: "Callbacks HTTP firmados hacia tu sistema",
};

export default async function WebhooksSettingsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const webhooks = await listOrgWebhooks();
  const canManage = org.role === "owner" || org.role === "admin";

  return (
    <div>
      <PageBreadcrumb pageTitle="Webhooks" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Webhooks salientes
          </h3>
          <p className="text-sm text-gray-500">
            Integra CRM / ERP con eventos del inbox.
          </p>
        </div>
        <WebhooksPanel webhooks={webhooks} canManage={canManage} />
      </div>
    </div>
  );
}

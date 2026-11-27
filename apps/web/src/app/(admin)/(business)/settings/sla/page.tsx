import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { SlaSettingsForm } from "@/components/settings/SlaSettingsForm";
import { getCurrentOrg } from "@/lib/org/current";
import { getSlaSettings } from "@/lib/sla/actions";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "SLA | nucleoflow",
  description: "Objetivos de tiempo de respuesta",
};

export default async function SlaSettingsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const settings = await getSlaSettings();
  const canEdit = org.role === "owner" || org.role === "admin";

  return (
    <div>
      <PageBreadcrumb pageTitle="SLA" />
      <div className="max-w-2xl rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Políticas SLA
          </h3>
        </div>
        <SlaSettingsForm initial={settings} canEdit={canEdit} />
      </div>
    </div>
  );
}

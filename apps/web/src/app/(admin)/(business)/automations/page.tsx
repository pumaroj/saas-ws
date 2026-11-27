import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { AutomationsPanel } from "@/components/automations/AutomationsPanel";
import { listAutomations } from "@/lib/automations/actions";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Automatizaciones | nucleoflow",
  description: "Reglas y flujos automatizados",
};

export default async function AutomationsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const rules = await listAutomations();
  const canManage = org.role === "owner" || org.role === "admin";

  return (
    <div>
      <PageBreadcrumb pageTitle="Automatizaciones" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <AutomationsPanel initial={rules} canManage={canManage} />
      </div>
    </div>
  );
}

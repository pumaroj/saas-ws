import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { InboxAnalyticsDashboard } from "@/components/analytics/InboxAnalyticsDashboard";
import { getInboxAnalytics } from "@/lib/analytics/queries";
import { getCurrentOrg } from "@/lib/org/current";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Dashboard | nucleoflow",
  description: "Resumen operativo de conversaciones, canales e IA",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const data = await getInboxAnalytics();

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Dashboard" />
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Resumen real de {org.name}. Detalle en Estadísticas.
      </p>
      {data ? (
        <InboxAnalyticsDashboard data={data} />
      ) : (
        <p className="text-sm text-gray-500">Sin datos todavía.</p>
      )}
    </div>
  );
}

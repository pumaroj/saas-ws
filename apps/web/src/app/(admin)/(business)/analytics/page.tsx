import { InboxAnalyticsDashboard } from "@/components/analytics/InboxAnalyticsDashboard";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { getInboxAnalytics } from "@/lib/analytics/queries";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Estadísticas | nucleoflow",
  description: "Volumen, FRT y estado del inbox",
};

export default async function AnalyticsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const data = await getInboxAnalytics();

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Estadísticas" />
      <p className="text-sm text-gray-500">
        Métricas reales de {org.name}: conversaciones, volumen y primera
        respuesta (FRT).
      </p>
      {data ? (
        <InboxAnalyticsDashboard data={data} />
      ) : (
        <p className="text-sm text-gray-500">Sin datos.</p>
      )}
    </div>
  );
}

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { ApiKeysPanel } from "@/components/settings/ApiKeysPanel";
import { listApiKeys } from "@/lib/api-keys/actions";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "API Keys | nucleoflow",
  description: "Claves para la API pública",
};

export default async function ApiKeysSettingsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const keys = await listApiKeys();
  const canManage = org.role === "owner" || org.role === "admin";
  const apiBaseUrl =
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
    "http://localhost:4000";

  return (
    <div>
      <PageBreadcrumb pageTitle="API Keys" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            API Keys
          </h3>
          <p className="text-sm text-gray-500">
            Acceso programático de solo lectura al inbox de {org.name}.
          </p>
        </div>
        <ApiKeysPanel
          keys={keys}
          canManage={canManage}
          apiBaseUrl={apiBaseUrl}
        />
      </div>
    </div>
  );
}

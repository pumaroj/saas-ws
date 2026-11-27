import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { TeamsPanel } from "@/components/settings/TeamsPanel";
import { getCurrentOrg } from "@/lib/org/current";
import { listMembers } from "@/lib/org/members";
import { listTeams } from "@/lib/teams/actions";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Equipos | nucleoflow",
  description: "Teams de agentes",
};

export default async function TeamsSettingsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const [teams, members] = await Promise.all([listTeams(), listMembers()]);
  const canManage = org.role === "owner" || org.role === "admin";

  return (
    <div>
      <PageBreadcrumb pageTitle="Equipos" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Equipos
          </h3>
          <p className="text-sm text-gray-500">
            Grupos de agentes para {org.name}.
          </p>
        </div>
        <TeamsPanel teams={teams} members={members} canManage={canManage} />
      </div>
    </div>
  );
}

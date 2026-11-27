import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { AssistantsPanel } from "@/components/ai/AssistantsPanel";
import { listAssistants } from "@/lib/ai/assistants";
import { listKnowledgeBases } from "@/lib/ai/knowledge";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Asistentes IA | nucleoflow",
  description: "Configuración de asistentes",
};

export default async function AssistantsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const [assistants, knowledgeBases] = await Promise.all([
    listAssistants(),
    listKnowledgeBases(),
  ]);

  return (
    <div>
      <PageBreadcrumb pageTitle="Asistentes IA" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <AssistantsPanel
          assistants={assistants}
          knowledgeBases={knowledgeBases}
          canManage={org.role === "owner" || org.role === "admin"}
        />
      </div>
    </div>
  );
}

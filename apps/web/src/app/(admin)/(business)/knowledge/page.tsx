import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { KnowledgePanel } from "@/components/ai/KnowledgePanel";
import {
  listKnowledgeBases,
  listKnowledgeDocuments,
} from "@/lib/ai/knowledge";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Conocimiento | nucleoflow",
  description: "Documentos y base de conocimiento",
};

export default async function KnowledgePage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const [bases, documents] = await Promise.all([
    listKnowledgeBases(),
    listKnowledgeDocuments(),
  ]);

  return (
    <div>
      <PageBreadcrumb pageTitle="Conocimiento" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <KnowledgePanel
          bases={bases}
          documents={documents}
          canManage={org.role === "owner" || org.role === "admin"}
        />
      </div>
    </div>
  );
}

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { MembersPanel } from "@/components/settings/MembersPanel";
import { getAssignmentSettings } from "@/lib/assignment/actions";
import { getCurrentOrg } from "@/lib/org/current";
import { listMembers } from "@/lib/org/members";
import { createClient } from "@/lib/supabase/server";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Miembros | nucleoflow",
  description: "Usuarios y roles",
};

export default async function MembersSettingsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [members, assignment] = await Promise.all([
    listMembers(),
    getAssignmentSettings(),
  ]);

  return (
    <div>
      <PageBreadcrumb pageTitle="Miembros" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <div className="mb-5">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Equipo · {org.name}
          </h3>
          <p className="text-sm text-gray-500">
            Invita agentes y define roles (owner, admin, agent, viewer).
          </p>
        </div>
        <MembersPanel
          members={members}
          currentUserId={user?.id ?? null}
          currentRole={org.role}
          assignment={assignment}
        />
      </div>
    </div>
  );
}

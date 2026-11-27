import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CsatSettingsForm } from "@/components/settings/CsatSettingsForm";
import { OrganizationSettingsForm } from "@/components/settings/OrganizationSettingsForm";
import { getCsatSettings } from "@/lib/csat/actions";
import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Organización | nucleoflow",
  description: "Configuración de la empresa",
};

export default async function OrganizationSettingsPage() {
  const current = await getCurrentOrg();
  if (!current) redirect("/onboarding");

  const supabase = await createClient();
  const [{ data: org }, csat] = await Promise.all([
    supabase
      .from("organizations")
      .select("name, slug, timezone, locale, currency, country_code")
      .eq("id", current.organizationId)
      .single(),
    getCsatSettings(),
  ]);

  if (!org) redirect("/onboarding");

  const canEdit = current.role === "owner" || current.role === "admin";

  return (
    <div>
      <PageBreadcrumb pageTitle="Organización" />
      <div className="max-w-2xl space-y-6">
        <OrganizationSettingsForm
          initial={{
            name: org.name,
            slug: org.slug,
            timezone: org.timezone,
            locale: org.locale,
            currency: org.currency,
            countryCode: org.country_code,
            role: current.role,
          }}
        />
        <CsatSettingsForm initial={csat} canEdit={canEdit} />
      </div>
    </div>
  );
}

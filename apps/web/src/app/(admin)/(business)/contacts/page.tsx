import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { ContactsPanel } from "@/components/contacts/ContactsPanel";
import { createClient } from "@/lib/supabase/server";
import { getCurrentOrg } from "@/lib/org/current";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Contactos | nucleoflow",
  description: "CRM ligero de contactos",
};

export default async function ContactsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const supabase = await createClient();
  const { data } = await supabase
    .from("contacts")
    .select("id, display_name, phone_e164, created_at")
    .eq("organization_id", org.organizationId)
    .order("created_at", { ascending: false });

  const contacts = (data ?? []).map((c) => ({
    id: c.id,
    displayName: c.display_name,
    phoneE164: c.phone_e164,
    createdAt: c.created_at,
  }));

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Contactos" />
      <ContactsPanel contacts={contacts} />
    </div>
  );
}

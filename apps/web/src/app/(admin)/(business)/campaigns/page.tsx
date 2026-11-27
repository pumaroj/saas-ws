import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { CampaignsPanel } from "@/components/campaigns/CampaignsPanel";
import {
  listCampaignChannels,
  listCampaignContacts,
  listCampaigns,
} from "@/lib/campaigns/actions";
import { getCurrentOrg } from "@/lib/org/current";
import { listTemplates } from "@/lib/templates/actions";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Campañas | nucleoflow",
  description: "Broadcast con plantillas WhatsApp",
};

export default async function CampaignsPage() {
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const [campaigns, templates, contacts, channels] = await Promise.all([
    listCampaigns(),
    listTemplates(),
    listCampaignContacts(),
    listCampaignChannels(),
  ]);

  const canSend =
    org.role === "owner" || org.role === "admin" || org.role === "agent";

  return (
    <div className="space-y-6">
      <PageBreadcrumb pageTitle="Campañas" />
      <CampaignsPanel
        campaigns={campaigns}
        templates={templates}
        contacts={contacts}
        channels={channels}
        canSend={canSend}
      />
    </div>
  );
}

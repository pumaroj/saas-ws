import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { ConversationsInbox } from "@/components/conversations/ConversationsInbox";
import {
  getCurrentUserId,
  listConversations,
  listMessages,
} from "@/lib/conversations/queries";
import { listCannedResponses } from "@/lib/conversations/canned";
import {
  listConversationTagsMap,
  listOrgTags,
} from "@/lib/conversations/tags";
import { getCurrentOrg } from "@/lib/org/current";
import { listTemplates } from "@/lib/templates/actions";
import { listTeams } from "@/lib/teams/actions";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import React from "react";

export const metadata: Metadata = {
  title: "Conversaciones | nucleoflow",
  description: "Bandeja de conversaciones WhatsApp",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ c?: string }>;
};

export default async function ConversationsPage({ searchParams }: Props) {
  const params = await searchParams;
  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");

  const [
    conversations,
    currentUserId,
    orgTags,
    cannedResponses,
    templates,
    teams,
  ] = await Promise.all([
    listConversations(),
    getCurrentUserId(),
    listOrgTags(),
    listCannedResponses(),
    listTemplates(),
    listTeams(),
  ]);
  const selectedId =
    params.c && conversations.some((c) => c.id === params.c)
      ? params.c
      : (conversations[0]?.id ?? null);
  const [messages, tagsByConversation] = await Promise.all([
    selectedId ? listMessages(selectedId) : Promise.resolve([]),
    listConversationTagsMap(conversations.map((c) => c.id)),
  ]);

  const approvedTemplates = templates.filter((t) => t.status === "approved");
  const myTeamIds = currentUserId
    ? teams
        .filter((t) => t.memberIds.includes(currentUserId))
        .map((t) => t.id)
    : [];

  return (
    <div>
      <PageBreadcrumb pageTitle="Conversaciones" />
      <div className="h-[calc(100vh-120px)] overflow-hidden sm:h-[calc(100vh-140px)]">
        <ConversationsInbox
          organizationId={org.organizationId}
          initialConversations={conversations}
          initialMessages={messages}
          initialSelectedId={selectedId}
          currentUserId={currentUserId}
          orgTags={orgTags}
          tagsByConversation={tagsByConversation}
          cannedResponses={cannedResponses}
          approvedTemplates={approvedTemplates}
          teams={teams}
          myTeamIds={myTeamIds}
        />
      </div>
    </div>
  );
}

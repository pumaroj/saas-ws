"use client";

import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import Button from "@/components/ui/button/Button";
import { suggestReplyAction } from "@/lib/ai/suggest";
import {
  assignConversationAction,
  seedDemoConversationAction,
  sendOutboundMediaAction,
  sendOutboundMessageAction,
  sendTemplateMessageAction,
  updateContactNameAction,
  updateConversationStatusAction,
} from "@/lib/conversations/actions";
import { assignConversationTeamAction } from "@/lib/teams/actions";
import type { TeamRow } from "@/lib/teams/actions";
import {
  createCannedResponseAction,
  deleteCannedResponseAction,
  type CannedItem,
} from "@/lib/conversations/canned";
import {
  attachTagAction,
  createAndAttachTagAction,
  detachTagAction,
  type TagItem,
} from "@/lib/conversations/tags";
import type {
  ConversationFilter,
  ConversationListItem,
  MessageItem,
} from "@/lib/conversations/types";
import type { TemplateRow } from "@/lib/templates/actions";
import { useInboxRealtime } from "@/hooks/useInboxRealtime";
import { fetchInboxSnapshotAction } from "@/lib/conversations/inbox-snapshot";
import { extractTemplatePlaceholders } from "@nucleoflow/shared";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";

type Props = {
  organizationId: string;
  initialConversations: ConversationListItem[];
  initialMessages: MessageItem[];
  initialSelectedId: string | null;
  currentUserId: string | null;
  orgTags: TagItem[];
  tagsByConversation: Record<string, TagItem[]>;
  cannedResponses: CannedItem[];
  approvedTemplates: TemplateRow[];
  teams: TeamRow[];
  myTeamIds: string[];
};

const FILTERS: { id: ConversationFilter; label: string }[] = [
  { id: "open", label: "Abiertas" },
  { id: "mine", label: "Mías" },
  { id: "unassigned", label: "Sin asignar" },
  { id: "team", label: "Mi equipo" },
  { id: "sla", label: "SLA" },
  { id: "resolved", label: "Resueltas" },
  { id: "all", label: "Todas" },
];

function formatTime(iso: string | null) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("es", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "short",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function matchesFilter(
  c: ConversationListItem,
  filter: ConversationFilter,
  userId: string | null,
  myTeamIds: string[],
) {
  switch (filter) {
    case "open":
      return c.status === "open" || c.status === "pending";
    case "mine":
      return Boolean(userId) && c.assigneeId === userId;
    case "unassigned":
      return !c.assigneeId;
    case "team":
      return Boolean(c.teamId) && myTeamIds.includes(c.teamId!);
    case "sla":
      return c.slaFirstResponseBreach || c.slaResolutionBreach;
    case "resolved":
      return c.status === "resolved";
    case "all":
    default:
      return true;
  }
}

function statusDot(status: string) {
  if (status === "resolved") return "bg-gray-400";
  if (status === "pending") return "bg-warning-500";
  return "bg-success-500";
}

export function ConversationsInbox({
  initialConversations,
  initialMessages,
  organizationId,
  initialSelectedId,
  currentUserId,
  orgTags,
  tagsByConversation,
  cannedResponses,
  approvedTemplates,
  teams,
  myTeamIds,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [infoSuggest, setInfoSuggest] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId);
  const [conversations, setConversations] = useState(initialConversations);
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [internalNote, setInternalNote] = useState(false);
  const [filter, setFilter] = useState<ConversationFilter>("open");
  const [search, setSearch] = useState("");
  const [contactName, setContactName] = useState("");
  const [newTag, setNewTag] = useState("");
  const [showContactMobile, setShowContactMobile] = useState(false);
  const [showCanned, setShowCanned] = useState(false);
  const [cannedCode, setCannedCode] = useState("");
  const [cannedBody, setCannedBody] = useState("");
  const [templateId, setTemplateId] = useState(
    () => approvedTemplates[0]?.id ?? "",
  );
  const [templateParams, setTemplateParams] = useState<Record<string, string>>(
    {},
  );
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const messagesScrollRef = React.useRef<HTMLDivElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConversations(initialConversations);
  }, [initialConversations]);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  // Keep the thread pinned to the latest message (inbound realtime + send).
  const lastMessageId = messages[messages.length - 1]?.id ?? null;
  useEffect(() => {
    const end = messagesEndRef.current;
    const scroller = messagesScrollRef.current;
    if (!end || !scroller) return;
    // rAF: wait for DOM paint after state update
    const id = window.requestAnimationFrame(() => {
      end.scrollIntoView({ block: "end", behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [selectedId, lastMessageId, messages.length]);

  const applySnapshot = useCallback(
    (data: {
      conversations: ConversationListItem[];
      messages: MessageItem[];
    }) => {
      setConversations(data.conversations);
      setMessages(data.messages);
    },
    [],
  );

  const realtimeStatus = useInboxRealtime(organizationId, selectedId, {
    onSnapshot: applySnapshot,
  });

  const pullSnapshot = useCallback(
    async (conversationId: string | null) => {
      try {
        const snap = await fetchInboxSnapshotAction(conversationId);
        applySnapshot(snap);
      } catch (err) {
        console.warn("[inbox] pull failed", err);
      }
    },
    [applySnapshot],
  );

  // Recalc from live thread (realtime inbound must reopen the 24h window).
  const hoursSinceInbound = useMemo(() => {
    let latestMs = 0;
    for (const m of messages) {
      if (m.direction !== "inbound" || m.isInternal) continue;
      const t = new Date(m.createdAt).getTime();
      if (Number.isFinite(t) && t > latestMs) latestMs = t;
    }
    if (!latestMs) return null;
    return (Date.now() - latestMs) / (1000 * 60 * 60);
  }, [messages]);

  const outside24h =
    hoursSinceInbound === null || hoursSinceInbound > 24;
  const freeFormBlocked = outside24h && !internalNote;

  const selectedTemplate = useMemo(
    () => approvedTemplates.find((t) => t.id === templateId) ?? null,
    [approvedTemplates, templateId],
  );
  const templatePlaceholders = useMemo(
    () =>
      selectedTemplate
        ? extractTemplatePlaceholders(selectedTemplate.body)
        : [],
    [selectedTemplate],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (!matchesFilter(c, filter, currentUserId, myTeamIds)) return false;
      if (!q) return true;
      const hay = `${c.contact.displayName ?? ""} ${c.contact.phoneE164} ${c.lastMessagePreview ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [conversations, filter, currentUserId, myTeamIds, search]);

  const selected = useMemo(
    () => conversations.find((c) => c.id === selectedId) ?? null,
    [conversations, selectedId],
  );

  const selectedTags = selected
    ? (tagsByConversation[selected.id] ?? [])
    : [];

  useEffect(() => {
    setContactName(selected?.contact.displayName ?? "");
  }, [selected?.id, selected?.contact.displayName]);

  useEffect(() => {
    if (
      approvedTemplates.length > 0 &&
      !approvedTemplates.some((t) => t.id === templateId)
    ) {
      setTemplateId(approvedTemplates[0].id);
    }
  }, [approvedTemplates, templateId]);

  function selectConversation(id: string) {
    setSelectedId(id);
    setShowContactMobile(false);
    router.replace(`/conversations?c=${id}`);
    void pullSnapshot(id);
  }

  function runAction(
    fn: () => Promise<{ ok: true } | { ok: false; error: string }>,
  ) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await pullSnapshot(selectedId);
    });
  }

  function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    const text = draft;
    const asInternal = internalNote;
    setDraft("");
    setError(null);
    startTransition(async () => {
      const result = await sendOutboundMessageAction(selectedId, text, {
        internal: asInternal,
      });
      if (!result.ok) {
        setError(result.error);
        setDraft(text);
        return;
      }
      await pullSnapshot(selectedId);
    });
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedId) return;
    setError(null);
    const fd = new FormData();
    fd.set("file", file);
    if (draft.trim()) fd.set("caption", draft.trim());
    startTransition(async () => {
      const result = await sendOutboundMediaAction(selectedId, fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft("");
      await pullSnapshot(selectedId);
    });
  }

  function addTag(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !newTag.trim()) return;
    const name = newTag;
    setNewTag("");
    runAction(() => createAndAttachTagAction(selectedId, name));
  }

  return (
    <div className="flex h-full overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      {/* ── List (Chatwoot-like left rail) ── */}
      <aside className="flex w-full flex-col border-r border-gray-200 dark:border-gray-800 xl:w-[320px] xl:shrink-0">
        <div className="flex items-center justify-between gap-2 border-b border-gray-200 px-3 py-2.5 dark:border-gray-800">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              Conversaciones
            </h2>
            <p className="text-[11px] text-gray-500">
              {filtered.length}
              {realtimeStatus === "live" ? (
                <span className="text-success-600 dark:text-success-400">
                  {" "}
                  · en vivo
                </span>
              ) : realtimeStatus === "connecting" ? (
                <span className="text-gray-400"> · conectando…</span>
              ) : realtimeStatus === "error" ? (
                <span className="text-error-500"> · sin realtime</span>
              ) : null}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => runAction(() => seedDemoConversationAction())}
          >
            Demo
          </Button>
        </div>

        <div className="border-b border-gray-200 px-3 py-2 dark:border-gray-800">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar contacto o mensaje…"
            className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 px-3 text-xs text-gray-800 outline-hidden focus:border-brand-300 focus:bg-white focus:ring-2 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
          />
          <div className="mt-2 flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  filter === f.id
                    ? "bg-brand-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="custom-scrollbar flex-1 overflow-auto">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-gray-500">
              Sin resultados. Cambia el filtro o crea un Demo.
            </div>
          ) : (
            filtered.map((c) => {
              const active = c.id === selectedId;
              const title =
                c.contact.displayName || c.contact.phoneE164 || "Contacto";
              const tags = tagsByConversation[c.id] ?? [];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectConversation(c.id)}
                  className={`flex w-full items-start gap-3 border-b border-gray-100 px-3 py-2.5 text-left transition dark:border-gray-800/80 ${
                    active
                      ? "bg-brand-50/80 dark:bg-brand-500/10"
                      : "hover:bg-gray-50 dark:hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="relative shrink-0">
                    <div className="bg-brand-500/15 text-brand-700 dark:text-brand-400 flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold">
                      {title.slice(0, 1).toUpperCase()}
                    </div>
                    <span
                      className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-gray-900 ${statusDot(c.status)}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-gray-800 dark:text-white/90">
                        {title}
                      </span>
                      <span className="shrink-0 text-[10px] text-gray-400">
                        {formatTime(c.lastMessageAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-gray-500">
                      {c.lastMessagePreview ?? "Sin mensajes"}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      {c.slaFirstResponseBreach || c.slaResolutionBreach ? (
                        <span className="rounded bg-error-500/15 px-1.5 py-0.5 text-[10px] font-medium text-error-500">
                          SLA
                        </span>
                      ) : null}
                      {c.teamName ? (
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500 dark:bg-white/10">
                          {c.teamName}
                        </span>
                      ) : null}
                      {!c.assigneeId ? (
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-500 dark:bg-white/5">
                          sin asignar
                        </span>
                      ) : null}
                      {tags.slice(0, 3).map((t) => (
                        <span
                          key={t.id}
                          className="rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
                          style={{ backgroundColor: t.color }}
                        >
                          {t.name}
                        </span>
                      ))}
                    </div>
                  </div>
                  {c.unreadCount > 0 ? (
                    <span className="bg-brand-500 mt-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {c.unreadCount}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* ── Thread ── */}
      <section className="flex min-w-0 flex-1 flex-col bg-gray-50/40 dark:bg-gray-900">
        {selected ? (
          <>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-2.5 dark:border-gray-800 dark:bg-gray-900">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-gray-800 dark:text-white/90">
                  {selected.contact.displayName || selected.contact.phoneE164}
                </h3>
                <p className="text-[11px] text-gray-500">
                  {selected.contact.phoneE164}
                  {selected.assigneeId === currentUserId
                    ? " · tú"
                    : selected.assigneeId
                      ? " · asignada"
                      : " · sin asignar"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-600 xl:hidden dark:border-gray-700 dark:text-gray-300"
                  onClick={() => setShowContactMobile((v) => !v)}
                >
                  Contacto
                </button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    runAction(() =>
                      assignConversationAction(
                        selected.id,
                        selected.assigneeId === currentUserId
                          ? "unassign"
                          : "me",
                      ),
                    )
                  }
                >
                  {selected.assigneeId === currentUserId
                    ? "Desasignar"
                    : "Asignarme"}
                </Button>
                {!selected.assigneeId ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    title="Round-robin al siguiente agente"
                    onClick={() =>
                      runAction(() =>
                        assignConversationAction(selected.id, "round_robin"),
                      )
                    }
                  >
                    Auto-asignar
                  </Button>
                ) : null}
                {selected.status !== "resolved" ? (
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      runAction(() =>
                        updateConversationStatusAction(selected.id, "resolved"),
                      )
                    }
                  >
                    Resolver
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      runAction(() =>
                        updateConversationStatusAction(selected.id, "open"),
                      )
                    }
                  >
                    Reabrir
                  </Button>
                )}
                {selected.status === "open" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      runAction(() =>
                        updateConversationStatusAction(selected.id, "pending"),
                      )
                    }
                  >
                    Pendiente
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pending}
                  onClick={() => {
                    setError(null);
                    startTransition(async () => {
                      const result = await suggestReplyAction(selected.id);
                      if (!result.ok) {
                        setError(result.error);
                        return;
                      }
                      setDraft(result.suggestion);
                      setInternalNote(false);
                      setInfoSuggest(
                        result.source === "openai"
                          ? "Sugerencia OpenAI"
                          : result.source === "knowledge"
                            ? "Sugerencia desde conocimiento"
                            : "Sugerencia básica",
                      );
                    });
                  }}
                >
                  Sugerir IA
                </Button>
              </div>
            </header>

            {showContactMobile ? (
              <div className="border-b border-gray-200 bg-white p-3 xl:hidden dark:border-gray-800 dark:bg-gray-900">
                <ContactPanel
                  selected={selected}
                  currentUserId={currentUserId}
                  contactName={contactName}
                  setContactName={setContactName}
                  selectedTags={selectedTags}
                  orgTags={orgTags}
                  newTag={newTag}
                  setNewTag={setNewTag}
                  pending={pending}
                  teams={teams}
                  onSaveName={() =>
                    runAction(() =>
                      updateContactNameAction(
                        selected.contact.id,
                        contactName,
                      ),
                    )
                  }
                  onAddTag={addTag}
                  onAttach={(tagId) =>
                    runAction(() => attachTagAction(selected.id, tagId))
                  }
                  onDetach={(tagId) =>
                    runAction(() => detachTagAction(selected.id, tagId))
                  }
                  onAssignTeam={(teamId) =>
                    runAction(() =>
                      assignConversationTeamAction(selected.id, teamId),
                    )
                  }
                />
              </div>
            ) : null}

            <div
              ref={messagesScrollRef}
              className="custom-scrollbar flex-1 space-y-2.5 overflow-auto px-4 py-3"
            >
              {messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-500">
                  No hay mensajes en este hilo.
                </p>
              ) : (
                messages.map((m) => {
                  if (m.isInternal) {
                    return (
                      <div key={m.id} className="flex justify-center">
                        <div className="max-w-[90%] rounded-lg border border-dashed border-amber-300/80 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
                          <p className="text-[10px] font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-300">
                            Nota interna
                          </p>
                          <p className="mt-0.5 whitespace-pre-wrap">{m.body}</p>
                          <p className="mt-1 text-[10px] opacity-60">
                            {formatTime(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  }
                  const outbound = m.direction === "outbound";
                  return (
                    <div
                      key={m.id}
                      className={`flex ${outbound ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-theme-xs ${
                          outbound
                            ? "rounded-br-md bg-brand-500 text-white"
                            : "rounded-bl-md bg-white text-gray-800 dark:bg-white/5 dark:text-white/90"
                        }`}
                      >
                        {(m.attachments ?? []).map((a) =>
                          a.mimeType?.startsWith("image/") && a.url ? (
                            <a
                              key={a.id}
                              href={a.url}
                              target="_blank"
                              rel="noreferrer"
                              className="mb-2 block overflow-hidden rounded-lg"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={a.url}
                                alt={a.fileName}
                                className="max-h-56 w-full object-cover"
                              />
                            </a>
                          ) : (
                            <a
                              key={a.id}
                              href={a.url ?? "#"}
                              target="_blank"
                              rel="noreferrer"
                              className={`mb-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs ${
                                outbound
                                  ? "bg-white/15 text-white"
                                  : "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-200"
                              }`}
                            >
                              📎 {a.fileName || "archivo"}
                            </a>
                          ),
                        )}
                        {m.body &&
                        !(
                          (m.attachments?.length ?? 0) > 0 &&
                          /^\[(imagen|audio|video|archivo|documento|sticker)\]/i.test(
                            m.body.trim(),
                          )
                        ) &&
                        !(
                          (m.type === "image" ||
                            m.type === "audio" ||
                            m.type === "video" ||
                            m.type === "document") &&
                          (m.attachments?.length ?? 0) > 0
                        ) ? (
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        ) : null}
                        {(m.attachments?.length ?? 0) === 0 &&
                        (m.type === "image" ||
                          /^\[imagen\]/i.test(m.body?.trim() ?? "")) ? (
                          <p
                            className={`mb-1 text-xs ${
                              outbound ? "text-white/80" : "text-gray-500"
                            }`}
                          >
                            Imagen (sin vista previa)
                          </p>
                        ) : null}
                        <p
                          className={`mt-1 text-[10px] ${
                            outbound ? "text-white/70" : "text-gray-400"
                          }`}
                        >
                          {formatTime(m.createdAt)}
                          {outbound ? ` · ${m.status}` : ""}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} className="h-px w-full shrink-0" />
            </div>

            <div className="border-t border-gray-200 bg-white px-3 py-2.5 dark:border-gray-800 dark:bg-gray-900">
              {outside24h ? (
                <div className="mb-2 rounded-lg border border-warning-200 bg-warning-50 px-2.5 py-1.5 text-[11px] text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400">
                  Ventana 24h cerrada
                  {hoursSinceInbound === null
                    ? " (sin mensaje del cliente)"
                    : ` (~${Math.floor(hoursSinceInbound)}h)`}
                  . Solo plantillas aprobadas o nota interna.{" "}
                  <a
                    href="/templates"
                    className="font-medium underline underline-offset-2"
                  >
                    Gestionar plantillas
                  </a>
                </div>
              ) : null}

              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-[11px] text-gray-500">
                  <input
                    type="checkbox"
                    checked={internalNote}
                    onChange={(e) => setInternalNote(e.target.checked)}
                    className="rounded border-gray-300 text-brand-500 focus:ring-brand-500"
                  />
                  Nota interna (no sale por WhatsApp)
                </label>
                {!freeFormBlocked ? (
                  <button
                    type="button"
                    onClick={() => setShowCanned((v) => !v)}
                    className="text-[11px] font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
                  >
                    {showCanned ? "Cerrar respuestas" : "Respuestas rápidas"}
                  </button>
                ) : null}
              </div>

              {showCanned && !freeFormBlocked ? (
                <div className="mb-2 rounded-xl border border-gray-200 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800/60">
                  <p className="mb-1.5 text-[11px] font-medium text-gray-500">
                    Insertar en el mensaje
                  </p>
                  {cannedResponses.length === 0 ? (
                    <p className="mb-2 text-xs text-gray-400">
                      Aún no hay respuestas. Crea una abajo (ej.{" "}
                      <code className="text-[10px]">/hola</code>).
                    </p>
                  ) : (
                    <div className="mb-2 max-h-28 space-y-1 overflow-auto">
                      {cannedResponses.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start gap-1 rounded-lg bg-white px-2 py-1.5 dark:bg-gray-900"
                        >
                          <button
                            type="button"
                            className="min-w-0 flex-1 text-left"
                            onClick={() => {
                              setDraft((prev) =>
                                prev ? `${prev}\n${c.content}` : c.content,
                              );
                              setShowCanned(false);
                            }}
                          >
                            <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-400">
                              /{c.shortCode}
                            </span>
                            <p className="truncate text-xs text-gray-600 dark:text-gray-300">
                              {c.content}
                            </p>
                          </button>
                          <button
                            type="button"
                            title="Eliminar"
                            disabled={pending}
                            className="shrink-0 px-1 text-xs text-gray-400 hover:text-error-500"
                            onClick={() =>
                              runAction(() => deleteCannedResponseAction(c.id))
                            }
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <form
                    className="flex flex-col gap-1 sm:flex-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const code = cannedCode;
                      const body = cannedBody;
                      setCannedCode("");
                      setCannedBody("");
                      runAction(() =>
                        createCannedResponseAction({
                          shortCode: code,
                          content: body,
                        }),
                      );
                    }}
                  >
                    <input
                      value={cannedCode}
                      onChange={(e) => setCannedCode(e.target.value)}
                      placeholder="código"
                      className="h-8 w-full rounded-lg border border-gray-200 bg-white px-2 text-xs dark:border-gray-600 dark:bg-gray-900 dark:text-white/90 sm:w-24"
                    />
                    <input
                      value={cannedBody}
                      onChange={(e) => setCannedBody(e.target.value)}
                      placeholder="Texto de la respuesta…"
                      className="h-8 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 text-xs dark:border-gray-600 dark:bg-gray-900 dark:text-white/90"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending || !cannedCode.trim() || !cannedBody.trim()}
                    >
                      Guardar
                    </Button>
                  </form>
                </div>
              ) : null}

              {freeFormBlocked ? (
                <div className="space-y-2">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <select
                      value={templateId}
                      onChange={(e) => {
                        setTemplateId(e.target.value);
                        setTemplateParams({});
                      }}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
                    >
                      {approvedTemplates.length === 0 ? (
                        <option value="">Sin plantillas approved</option>
                      ) : (
                        approvedTemplates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.language})
                          </option>
                        ))
                      )}
                    </select>
                    <Button
                      size="sm"
                      disabled={pending || !selectedId || !templateId}
                      onClick={() => {
                        if (!selectedId || !templateId) return;
                        const params = templatePlaceholders.map(
                          (n) => templateParams[String(n)] ?? "",
                        );
                        runAction(() =>
                          sendTemplateMessageAction(
                            selectedId,
                            templateId,
                            params,
                          ),
                        );
                      }}
                    >
                      Enviar plantilla
                    </Button>
                  </div>
                  {templatePlaceholders.length > 0 ? (
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {templatePlaceholders.map((n) => (
                        <input
                          key={n}
                          value={templateParams[String(n)] ?? ""}
                          onChange={(e) =>
                            setTemplateParams((prev) => ({
                              ...prev,
                              [String(n)]: e.target.value,
                            }))
                          }
                          placeholder={`Variable {{${n}}}`}
                          className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-xs dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                        />
                      ))}
                    </div>
                  ) : null}
                  {selectedTemplate ? (
                    <p className="text-[11px] text-gray-400 line-clamp-2">
                      {selectedTemplate.body}
                    </p>
                  ) : null}
                </div>
              ) : (
                <form onSubmit={sendMessage} className="flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf,audio/mpeg,audio/ogg,video/mp4"
                    className="hidden"
                    onChange={onPickFile}
                  />
                  <button
                    type="button"
                    title="Adjuntar archivo"
                    aria-label="Adjuntar archivo"
                    disabled={pending || internalNote || !selectedId}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-visible rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:hover:bg-white/5"
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0 overflow-visible"
                      aria-hidden
                    >
                      <path d="M15.5 7.5l-6.8 6.8a2.4 2.4 0 003.4 3.4l7.5-7.5a4 4 0 00-5.7-5.7L6.2 12.2a5.6 5.6 0 007.9 7.9l6.1-6.1" />
                    </svg>
                  </button>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      internalNote
                        ? "Nota para el equipo…"
                        : "Escribe un mensaje… (o adjunta un archivo)"
                    }
                    className="h-11 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-800 outline-hidden focus:border-brand-300 focus:bg-white focus:ring-3 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
                  />
                  <Button size="sm" disabled={pending || !draft.trim()}>
                    {internalNote ? "Nota" : "Enviar"}
                  </Button>
                </form>
              )}

            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <WhatsAppIcon size={56} alt="" />
            <p className="text-base font-medium text-gray-800 dark:text-white/90">
              Selecciona una conversación
            </p>
            <p className="max-w-xs text-sm text-gray-500">
              Misma lógica que un inbox compartido: filtrar, asignar, etiquetar
              y responder.
            </p>
            <Button
              size="sm"
              disabled={pending}
              onClick={() => runAction(() => seedDemoConversationAction())}
            >
              Crear conversación demo
            </Button>
          </div>
        )}

        {infoSuggest ? (
          <p className="px-4 pb-1 text-xs text-brand-600 dark:text-brand-400">
            {infoSuggest}
          </p>
        ) : null}
        {error ? (
          <p className="text-error-500 px-4 pb-3 text-sm" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      {/* ── Contact panel (right) ── */}
      {selected ? (
        <aside className="hidden w-[260px] shrink-0 flex-col border-l border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 xl:flex">
          <div className="border-b border-gray-200 px-3 py-2.5 dark:border-gray-800">
            <h2 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              Detalles
            </h2>
            <p className="text-[11px] text-gray-500">Contacto y etiquetas</p>
          </div>
          <div className="custom-scrollbar flex-1 overflow-auto p-3">
            <ContactPanel
              selected={selected}
              currentUserId={currentUserId}
              contactName={contactName}
              setContactName={setContactName}
              selectedTags={selectedTags}
              orgTags={orgTags}
              newTag={newTag}
              setNewTag={setNewTag}
              pending={pending}
              teams={teams}
              onSaveName={() =>
                runAction(() =>
                  updateContactNameAction(selected.contact.id, contactName),
                )
              }
              onAddTag={addTag}
              onAttach={(tagId) =>
                runAction(() => attachTagAction(selected.id, tagId))
              }
              onDetach={(tagId) =>
                runAction(() => detachTagAction(selected.id, tagId))
              }
              onAssignTeam={(teamId) =>
                runAction(() =>
                  assignConversationTeamAction(selected.id, teamId),
                )
              }
            />
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function ContactPanel({
  selected,
  currentUserId,
  contactName,
  setContactName,
  selectedTags,
  orgTags,
  newTag,
  setNewTag,
  pending,
  teams,
  onSaveName,
  onAddTag,
  onAttach,
  onDetach,
  onAssignTeam,
}: {
  selected: ConversationListItem;
  currentUserId: string | null;
  contactName: string;
  setContactName: (v: string) => void;
  selectedTags: TagItem[];
  orgTags: TagItem[];
  newTag: string;
  setNewTag: (v: string) => void;
  pending: boolean;
  teams: TeamRow[];
  onSaveName: () => void;
  onAddTag: (e: React.FormEvent) => void;
  onAttach: (tagId: string) => void;
  onDetach: (tagId: string) => void;
  onAssignTeam: (teamId: string | null) => void;
}) {
  const attachedIds = new Set(selectedTags.map((t) => t.id));
  const available = orgTags.filter((t) => !attachedIds.has(t.id));

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-1 block text-[11px] font-medium text-gray-500">
          Nombre
        </label>
        <input
          value={contactName}
          onChange={(e) => setContactName(e.target.value)}
          onBlur={onSaveName}
          className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 px-2.5 text-sm outline-hidden focus:border-brand-300 focus:bg-white focus:ring-2 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
        />
      </div>
      <div>
        <p className="mb-1 text-[11px] font-medium text-gray-500">Teléfono</p>
        <p className="text-sm text-gray-800 dark:text-white/90">
          {selected.contact.phoneE164 || "—"}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="mb-1 text-[11px] font-medium text-gray-500">Estado</p>
          <p className="text-sm capitalize text-gray-800 dark:text-white/90">
            {selected.status}
          </p>
        </div>
        <div>
          <p className="mb-1 text-[11px] font-medium text-gray-500">Asignación</p>
          <p className="text-sm text-gray-800 dark:text-white/90">
            {selected.assigneeId === currentUserId
              ? "Tú"
              : selected.assigneeId
                ? "Agente"
                : "Libre"}
          </p>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-[11px] font-medium text-gray-500">
          Equipo
        </label>
        <select
          value={selected.teamId ?? ""}
          disabled={pending}
          onChange={(e) => onAssignTeam(e.target.value || null)}
          className="h-9 w-full rounded-lg border border-gray-200 bg-gray-50 px-2 text-sm dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
        >
          <option value="">Sin equipo</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <p className="mb-1 text-[11px] font-medium text-gray-500">SLA</p>
        <p className="text-sm text-gray-800 dark:text-white/90">
          {selected.slaFirstResponseBreach
            ? "1ª respuesta fuera de plazo"
            : selected.slaResolutionBreach
              ? "Resolución fuera de plazo"
              : selected.slaWaitingMinutes != null
                ? `Esperando ${selected.slaWaitingMinutes} min`
                : "—"}
        </p>
      </div>
      <div>
        <p className="mb-1 text-[11px] font-medium text-gray-500">CSAT</p>
        <p className="text-sm text-gray-800 dark:text-white/90">
          {selected.csatRating != null
            ? `${selected.csatRating} / 5`
            : selected.csatPending
              ? "Encuesta enviada · esperando"
              : "—"}
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-medium text-gray-500">Etiquetas</p>
        <div className="mb-2 flex flex-wrap gap-1">
          {selectedTags.length === 0 ? (
            <span className="text-xs text-gray-400">Ninguna aún</span>
          ) : (
            selectedTags.map((t) => (
              <button
                key={t.id}
                type="button"
                title="Quitar"
                disabled={pending}
                onClick={() => onDetach(t.id)}
                className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
                style={{ backgroundColor: t.color }}
              >
                {t.name} ×
              </button>
            ))
          )}
        </div>
        {available.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-1">
            {available.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={pending}
                onClick={() => onAttach(t.id)}
                className="rounded-full border border-dashed border-gray-300 px-2 py-0.5 text-[11px] text-gray-600 hover:border-brand-400 hover:text-brand-600 dark:border-gray-600 dark:text-gray-300"
              >
                + {t.name}
              </button>
            ))}
          </div>
        ) : null}
        <form onSubmit={onAddTag} className="flex gap-1">
          <input
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            placeholder="Nueva etiqueta"
            className="h-8 min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-2 text-xs outline-hidden focus:border-brand-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white/90"
          />
          <Button size="sm" variant="outline" disabled={pending || !newTag.trim()}>
            +
          </Button>
        </form>
      </div>
    </div>
  );
}

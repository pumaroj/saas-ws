"use client";

import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import Button from "@/components/ui/button/Button";
import {
  createAndSendCampaignAction,
  type CampaignContactOption,
  type CampaignRow,
} from "@/lib/campaigns/actions";
import type { TemplateRow } from "@/lib/templates/actions";
import { useRouter } from "next/navigation";
import React, { useMemo, useState, useTransition } from "react";

type ChannelOpt = { id: string; name: string; type: string };

type Props = {
  campaigns: CampaignRow[];
  templates: TemplateRow[];
  contacts: CampaignContactOption[];
  channels: ChannelOpt[];
  canSend: boolean;
};

function statusLabel(s: string): string {
  switch (s) {
    case "completed":
      return "Completada";
    case "sending":
      return "Enviando";
    case "failed":
      return "Fallida";
    case "draft":
      return "Borrador";
    default:
      return s;
  }
}

export function CampaignsPanel({
  campaigns,
  templates,
  contacts,
  channels,
  canSend,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const approved = useMemo(
    () => templates.filter((t) => t.status === "approved"),
    [templates],
  );

  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState(approved[0]?.id ?? "");
  const [channelId, setChannelId] = useState(channels[0]?.id ?? "");
  const [audienceAll, setAudienceAll] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [paramStr, setParamStr] = useState("");

  const selectedTemplate = approved.find((t) => t.id === templateId);

  function toggleContact(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    setError(null);
    setInfo(null);

    const bodyParams = paramStr
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    startTransition(async () => {
      const result = await createAndSendCampaignAction({
        name,
        templateId,
        channelId,
        contactIds: audienceAll ? [] : [...selected],
        bodyParams,
        audienceAll,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setInfo(
        `Campaña enviada: ${result.sent ?? 0} ok · ${result.failed ?? 0} fallos · ${result.skipped ?? 0} omitidos.`,
      );
      setName("");
      setSelected(new Set());
      setParamStr("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex max-w-2xl gap-3">
        <WhatsAppIcon size={32} className="mt-0.5" alt="" />
        <p className="text-sm text-gray-500">
          Envío one-off de una plantilla WhatsApp{" "}
          <code className="text-xs">approved</code> a contactos (máx. 100).
          Respeta políticas de Meta: solo plantillas aprobadas, sin spam de
          texto libre.
        </p>
      </div>

      {canSend ? (
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
        >
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">
            Nueva campaña
          </h3>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Nombre
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm outline-hidden focus:border-brand-300 focus:ring-2 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                placeholder="Promo marzo"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Canal
              </label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {channels.length === 0 ? (
                  <option value="">Sin canales</option>
                ) : (
                  channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.type})
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Plantilla
              </label>
              <select
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {approved.length === 0 ? (
                  <option value="">No hay plantillas approved</option>
                ) : (
                  approved.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.language}
                    </option>
                  ))
                )}
              </select>
              {selectedTemplate ? (
                <p className="mt-1 line-clamp-2 text-xs text-gray-400">
                  {selectedTemplate.body}
                </p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-gray-500">
                Variables del body (1, 2, …) separadas por coma
              </label>
              <input
                value={paramStr}
                onChange={(e) => setParamStr(e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm outline-hidden focus:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                placeholder="Juan, 20%"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={audienceAll}
              onChange={(e) => setAudienceAll(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-brand-500"
            />
            Todos los contactos (máx. 100)
          </label>

          {!audienceAll ? (
            <div>
              <p className="mb-2 text-xs font-medium text-gray-500">
                Contactos ({selected.size} seleccionados)
              </p>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-gray-100 p-2 dark:border-gray-800">
                {contacts.length === 0 ? (
                  <p className="text-xs text-gray-400">Sin contactos.</p>
                ) : (
                  contacts.map((c) => (
                    <label
                      key={c.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-white/5"
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(c.id)}
                        onChange={() => toggleContact(c.id)}
                        className="h-3.5 w-3.5 rounded border-gray-300 text-brand-500"
                      />
                      <span className="min-w-0 flex-1 truncate text-gray-800 dark:text-white/90">
                        {c.displayName || "Sin nombre"}
                      </span>
                      <span className="text-xs text-gray-400">
                        {c.phoneE164}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="text-error-500 text-sm" role="alert">
              {error}
            </p>
          ) : null}
          {info ? (
            <p className="text-sm text-success-500" role="status">
              {info}
            </p>
          ) : null}

          <Button
            size="sm"
            disabled={
              pending ||
              !templateId ||
              !channelId ||
              (!audienceAll && selected.size === 0)
            }
          >
            {pending ? "Enviando…" : "Crear y enviar"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-gray-500">Sin permiso para enviar campañas.</p>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="border-b border-gray-100 px-5 py-3 dark:border-gray-800">
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Historial
          </h3>
        </div>
        {campaigns.length === 0 ? (
          <p className="px-5 py-8 text-sm text-gray-400">Aún no hay campañas.</p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {campaigns.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {c.name}
                  </p>
                  <p className="text-xs text-gray-400">
                    {c.templateName ?? "—"} · {statusLabel(c.status)} ·{" "}
                    {new Date(c.createdAt).toLocaleString()}
                  </p>
                </div>
                <p className="text-xs text-gray-500">
                  {c.sentCount}/{c.totalCount} ok
                  {c.failedCount ? ` · ${c.failedCount} fail` : ""}
                  {c.skippedCount ? ` · ${c.skippedCount} skip` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

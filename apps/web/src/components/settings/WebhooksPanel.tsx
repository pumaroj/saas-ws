"use client";

import Button from "@/components/ui/button/Button";
import {
  createOrgWebhookAction,
  deleteOrgWebhookAction,
  rotateOrgWebhookSecretAction,
  toggleOrgWebhookAction,
} from "@/lib/webhooks/actions";
import {
  WEBHOOK_EVENT_OPTIONS,
  type WebhookRow,
} from "@/lib/webhooks/types";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  webhooks: WebhookRow[];
  canManage: boolean;
};

export function WebhooksPanel({ webhooks, canManage }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>([
    "message.inbound",
    "conversation.created",
    "conversation.status_changed",
  ]);

  function run(
    fn: () => Promise<
      { ok: true; secret?: string } | { ok: false; error: string }
    >,
  ) {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.secret) {
        setRevealedSecret(result.secret);
        setInfo("Copia el secreto ahora; no se vuelve a mostrar completo.");
      } else {
        setInfo("Listo.");
      }
      router.refresh();
    });
  }

  function toggleEvent(value: string) {
    setEvents((prev) =>
      prev.includes(value) ? prev.filter((e) => e !== value) : [...prev, value],
    );
  }

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    run(() => createOrgWebhookAction({ name, url, events }));
    setName("");
    setUrl("");
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500">
        Recibe eventos del inbox en tu URL (HTTPS). Firma HMAC-SHA256 en{" "}
        <code className="text-xs">X-NF-Signature: sha256=…</code> sobre el body
        JSON.
      </p>

      {canManage ? (
        <form
          onSubmit={onCreate}
          className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
        >
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Nuevo webhook
          </h3>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre (ej. CRM sync)"
            required
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://ejemplo.com/hooks/nucleoflow"
            required
            type="url"
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <div className="flex flex-wrap gap-3">
            {WEBHOOK_EVENT_OPTIONS.map((ev) => (
              <label
                key={ev.value}
                className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300"
              >
                <input
                  type="checkbox"
                  checked={events.includes(ev.value)}
                  onChange={() => toggleEvent(ev.value)}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-brand-500"
                />
                {ev.label}
              </label>
            ))}
          </div>
          <Button size="sm" disabled={pending || !events.length}>
            {pending ? "Creando…" : "Crear webhook"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-gray-500">Solo owner/admin pueden gestionar.</p>
      )}

      {revealedSecret ? (
        <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
          <p className="mb-1 font-medium text-gray-800 dark:text-white/90">
            Secreto (cópialo)
          </p>
          <code className="break-all text-xs text-gray-700 dark:text-gray-200">
            {revealedSecret}
          </code>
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

      <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
        {webhooks.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-gray-400">
            Ningún webhook aún.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {webhooks.map((w) => (
              <li key={w.id} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                      {w.name}{" "}
                      <span
                        className={
                          w.enabled
                            ? "text-success-500"
                            : "text-gray-400"
                        }
                      >
                        · {w.enabled ? "activo" : "pausado"}
                      </span>
                    </p>
                    <p className="truncate text-xs text-gray-400">{w.url}</p>
                    <p className="text-xs text-gray-400">
                      Eventos: {w.events.join(", ") || "—"} · secreto{" "}
                      {w.secretPreview}
                    </p>
                    {w.lastDeliveredAt || w.lastError ? (
                      <p className="text-xs text-gray-500">
                        Último:{" "}
                        {w.lastStatus != null ? `HTTP ${w.lastStatus}` : "—"}
                        {w.lastError ? ` · ${w.lastError}` : ""}
                        {w.lastDeliveredAt
                          ? ` · ${new Date(w.lastDeliveredAt).toLocaleString()}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  {canManage ? (
                    <div className="flex flex-wrap gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() =>
                          run(() => toggleOrgWebhookAction(w.id, !w.enabled))
                        }
                      >
                        {w.enabled ? "Pausar" : "Activar"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() =>
                          run(() => rotateOrgWebhookSecretAction(w.id))
                        }
                      >
                        Rotar secreto
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => run(() => deleteOrgWebhookAction(w.id))}
                      >
                        Eliminar
                      </Button>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

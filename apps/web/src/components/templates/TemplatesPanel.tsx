"use client";

import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import Button from "@/components/ui/button/Button";
import {
  createTemplateAction,
  deleteTemplateAction,
  syncMetaTemplatesAction,
  type TemplateRow,
} from "@/lib/templates/actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  templates: TemplateRow[];
  canManage: boolean;
  hasCloudWaba: boolean;
};

export function TemplatesPanel({
  templates,
  canManage,
  hasCloudWaba,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("es");
  const [category, setCategory] = useState("UTILITY");
  const [status, setStatus] = useState("approved");
  const [body, setBody] = useState("");

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function syncFromMeta() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await syncMetaTemplatesAction();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setInfo(
        `Sync OK: ${result.total} en Meta · ${result.created} nuevas · ${result.updated} actualizadas.`,
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex max-w-2xl gap-3">
          <WhatsAppIcon size={32} className="mt-0.5" alt="" />
          <p className="text-sm text-gray-500">
            Plantillas WhatsApp para iniciar o retomar chats fuera de la ventana
            de 24h. Puedes crearlas a mano o sincronizarlas desde tu WABA de Meta
            Cloud. Solo status <code className="text-xs">approved</code> se usan
            en el inbox.
          </p>
        </div>
        {canManage ? (
          <Button
            size="sm"
            variant="outline"
            disabled={pending || !hasCloudWaba}
            onClick={syncFromMeta}
          >
            Sync desde Meta
          </Button>
        ) : null}
      </div>

      {!hasCloudWaba && canManage ? (
        <p className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:border-gray-700 dark:bg-white/[0.02]">
          Para sync: canal Meta Cloud activo con <strong>WABA ID</strong> +
          access token en{" "}
          <a href="/channels" className="text-brand-600 underline">
            Canales
          </a>
          .
        </p>
      ) : null}

      {canManage ? (
        <form
          className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              createTemplateAction({ name, language, category, body, status }),
            );
            setName("");
            setBody("");
          }}
        >
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Nueva plantilla (manual)
          </h3>
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="nombre_meta (snake_case)"
              className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 sm:col-span-1"
              required
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="es">es</option>
              <option value="es_ES">es_ES</option>
              <option value="en">en</option>
              <option value="en_US">en_US</option>
              <option value="pt_BR">pt_BR</option>
              <option value="it">it</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="UTILITY">UTILITY</option>
              <option value="MARKETING">MARKETING</option>
              <option value="AUTHENTICATION">AUTHENTICATION</option>
            </select>
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="Hola {{1}}, gracias por contactarnos…"
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            required
          />
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-10 rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="approved">approved (usable)</option>
              <option value="draft">draft</option>
              <option value="pending">pending</option>
              <option value="rejected">rejected</option>
            </select>
            <Button size="sm" disabled={pending || !name.trim() || !body.trim()}>
              Guardar
            </Button>
          </div>
        </form>
      ) : null}

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {info ? <p className="text-sm text-gray-600 dark:text-gray-300">{info}</p> : null}

      <div className="space-y-2">
        {templates.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-gray-700">
            Sin plantillas. Crea una o sincroniza desde Meta.
          </p>
        ) : (
          templates.map((t) => (
            <div
              key={t.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-800"
            >
              <div>
                <p className="font-medium text-gray-800 dark:text-white/90">
                  {t.name}{" "}
                  <span className="text-xs font-normal text-gray-400">
                    · {t.language} · {t.category} · {t.status}
                    {t.metaTemplateId ? " · Meta" : ""}
                  </span>
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-500">
                  {t.body}
                </p>
              </div>
              {canManage ? (
                <button
                  type="button"
                  className="text-xs text-error-500"
                  disabled={pending}
                  onClick={() => run(() => deleteTemplateAction(t.id))}
                >
                  Eliminar
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

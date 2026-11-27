"use client";

import Button from "@/components/ui/button/Button";
import {
  addKnowledgeDocumentAction,
  createKnowledgeBaseAction,
  deleteKnowledgeDocumentAction,
  type KnowledgeBaseRow,
  type KnowledgeDocRow,
} from "@/lib/ai/knowledge";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  bases: KnowledgeBaseRow[];
  documents: KnowledgeDocRow[];
  canManage: boolean;
};

export function KnowledgePanel({ bases, documents, canManage }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [kbName, setKbName] = useState("");
  const [kbId, setKbId] = useState(bases[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500">
        Pega FAQs o políticas como documentos de texto. El asistente las usa
        para sugerir respuestas (búsqueda ligera por palabras; embeddings
        después).
      </p>

      {canManage ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <form
            className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const res = await createKnowledgeBaseAction(kbName);
                if (res.ok && res.id) setKbId(res.id);
                setKbName("");
                return res;
              });
            }}
          >
            <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              Nueva base
            </h3>
            <input
              value={kbName}
              onChange={(e) => setKbName(e.target.value)}
              placeholder="FAQs tienda"
              className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              required
            />
            <Button size="sm" disabled={pending || !kbName.trim()}>
              Crear base
            </Button>
          </form>

          <form
            className="space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
            onSubmit={(e) => {
              e.preventDefault();
              if (!kbId) {
                setError("Crea o elige una base primero.");
                return;
              }
              run(() =>
                addKnowledgeDocumentAction({
                  knowledgeBaseId: kbId,
                  title,
                  body,
                }),
              );
              setTitle("");
              setBody("");
            }}
          >
            <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
              Añadir documento
            </h3>
            <select
              value={kbId}
              onChange={(e) => setKbId(e.target.value)}
              className="h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="">Elige base…</option>
              {bases.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título"
              className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              required
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={5}
              placeholder="Contenido / FAQ…"
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              required
            />
            <Button size="sm" disabled={pending || !title.trim() || !body.trim()}>
              Guardar documento
            </Button>
          </form>
        </div>
      ) : null}

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-gray-800 dark:text-white/90">
          Bases ({bases.length})
        </h3>
        <div className="mb-4 flex flex-wrap gap-2">
          {bases.map((b) => (
            <span
              key={b.id}
              className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"
            >
              {b.name} · {b.documentCount} docs
            </span>
          ))}
          {bases.length === 0 ? (
            <span className="text-xs text-gray-400">Ninguna aún</span>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        {documents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-gray-700">
            Sin documentos.
          </p>
        ) : (
          documents.map((d) => (
            <div
              key={d.id}
              className="rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-800"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-800 dark:text-white/90">
                    {d.title}
                  </p>
                  <p className="mt-1 line-clamp-3 text-xs text-gray-500">
                    {d.body}
                  </p>
                </div>
                {canManage ? (
                  <button
                    type="button"
                    className="text-xs text-error-500"
                    disabled={pending}
                    onClick={() =>
                      run(() => deleteKnowledgeDocumentAction(d.id))
                    }
                  >
                    Eliminar
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

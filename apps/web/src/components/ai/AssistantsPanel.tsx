"use client";

import Button from "@/components/ui/button/Button";
import {
  deleteAssistantAction,
  upsertAssistantAction,
  type AssistantRow,
} from "@/lib/ai/assistants";
import type { KnowledgeBaseRow } from "@/lib/ai/knowledge";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  assistants: AssistantRow[];
  knowledgeBases: KnowledgeBaseRow[];
  canManage: boolean;
};

export function AssistantsPanel({
  assistants,
  knowledgeBases,
  canManage,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("Asistente WhatsApp");
  const [prompt, setPrompt] = useState(
    "Eres un asistente de atención al cliente por WhatsApp. Responde breve, claro y en español.",
  );
  const [model, setModel] = useState("gpt-4o-mini");
  const [kbId, setKbId] = useState<string>("");
  const [isDefault, setIsDefault] = useState(true);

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
        Configura el asistente por defecto. En Conversaciones usa «Sugerir IA»
        para proponer una respuesta (OpenAI si hay{" "}
        <code className="text-xs">OPENAI_API_KEY</code>, si no usa conocimiento /
        fallback).
      </p>

      {canManage ? (
        <form
          className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              upsertAssistantAction({
                name,
                systemPrompt: prompt,
                model,
                knowledgeBaseId: kbId || null,
                isDefault,
              }),
            );
          }}
        >
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Nuevo asistente
          </h3>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            required
          />
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-gray-500">
              Modelo
              <input
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </label>
            <label className="text-xs text-gray-500">
              Base de conocimiento
              <select
                value={kbId}
                onChange={(e) => setKbId(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                <option value="">Ninguna</option>
                {knowledgeBases.map((kb) => (
                  <option key={kb.id} value={kb.id}>
                    {kb.name} ({kb.documentCount})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-500">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
            />
            Usar como asistente por defecto
          </label>
          <Button size="sm" disabled={pending}>
            Guardar asistente
          </Button>
        </form>
      ) : null}

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      <div className="space-y-2">
        {assistants.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-gray-700">
            Aún no hay asistentes.
          </p>
        ) : (
          assistants.map((a) => (
            <div
              key={a.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-gray-200 px-4 py-3 dark:border-gray-800"
            >
              <div>
                <p className="font-medium text-gray-800 dark:text-white/90">
                  {a.name}
                  {a.isDefault ? (
                    <span className="ml-2 text-xs text-brand-600">default</span>
                  ) : null}
                </p>
                <p className="text-xs text-gray-500">
                  {a.model}
                  {a.knowledgeBaseId ? " · con conocimiento" : ""}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-gray-400">
                  {a.systemPrompt}
                </p>
              </div>
              {canManage ? (
                <button
                  type="button"
                  className="text-xs text-error-500"
                  disabled={pending}
                  onClick={() => run(() => deleteAssistantAction(a.id))}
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

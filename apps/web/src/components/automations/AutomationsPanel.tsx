"use client";

import Button from "@/components/ui/button/Button";
import {
  createAutomationAction,
  deleteAutomationAction,
  toggleAutomationAction,
  type AutomationRow,
} from "@/lib/automations/actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

const EVENT_OPTIONS = [
  { value: "message.inbound", label: "Mensaje entrante" },
  { value: "conversation.created", label: "Conversación creada" },
  { value: "conversation.status_changed", label: "Cambio de estado" },
];

const CONDITION_OPTIONS = [
  { value: "always", label: "Siempre" },
  { value: "body_contains", label: "Mensaje contiene…" },
  { value: "status_is", label: "Estado es…" },
];

const ACTION_OPTIONS = [
  { value: "set_status", label: "Poner estado" },
  { value: "add_tag", label: "Añadir etiqueta" },
  { value: "add_note", label: "Nota interna" },
  { value: "unassign", label: "Desasignar" },
  { value: "assign_round_robin", label: "Asignar round-robin" },
];

type Props = {
  initial: AutomationRow[];
  canManage: boolean;
};

export function AutomationsPanel({ initial, canManage }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [event, setEvent] = useState("message.inbound");
  const [conditionType, setConditionType] = useState("body_contains");
  const [conditionValue, setConditionValue] = useState("");
  const [actionType, setActionType] = useState("add_tag");
  const [actionValue, setActionValue] = useState("");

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

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    run(() =>
      createAutomationAction({
        name,
        event,
        conditionType,
        conditionValue,
        actionType,
        actionValue,
      }),
    );
    setName("");
    setConditionValue("");
    setActionValue("");
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500">
        Reglas simples (sin canvas): evento → condición → acción. Inspirado en
        Chatwoot, pensado para ir rápido.
      </p>

      {canManage ? (
        <form
          onSubmit={onCreate}
          className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
        >
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Nueva regla
          </h3>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre (ej. VIP por saludo)"
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            required
          />
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="text-xs text-gray-500">
              Evento
              <select
                value={event}
                onChange={(e) => setEvent(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {EVENT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-gray-500">
              Condición
              <select
                value={conditionType}
                onChange={(e) => setConditionType(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {CONDITION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-gray-500">
              Valor condición
              <input
                value={conditionValue}
                onChange={(e) => setConditionValue(e.target.value)}
                placeholder="hola / open…"
                disabled={conditionType === "always"}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs text-gray-500">
              Acción
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              >
                {ACTION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-gray-500">
              Valor acción
              <input
                value={actionValue}
                onChange={(e) => setActionValue(e.target.value)}
                placeholder="pending / vip / texto nota…"
                disabled={actionType === "unassign"}
                className="mt-1 h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              />
            </label>
          </div>
          <Button size="sm" disabled={pending || !name.trim()}>
            Crear regla
          </Button>
        </form>
      ) : (
        <p className="text-sm text-gray-500">Solo owner/admin pueden editar reglas.</p>
      )}

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      <div className="space-y-2">
        {initial.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-200 p-6 text-center text-sm text-gray-500 dark:border-gray-700">
            Sin reglas. Ejemplo: evento «Mensaje entrante», contiene «hola»,
            acción «Añadir etiqueta» = vip.
          </p>
        ) : (
          initial.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]"
            >
              <div className="min-w-0">
                <p className="font-medium text-gray-800 dark:text-white/90">
                  {rule.name}
                  {!rule.enabled ? (
                    <span className="ml-2 text-xs text-gray-400">off</span>
                  ) : null}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {rule.event} ·{" "}
                  {rule.conditions
                    .map((c) =>
                      c.type === "always"
                        ? "siempre"
                        : `${c.type}:${c.value ?? ""}`,
                    )
                    .join(", ")}{" "}
                  →{" "}
                  {rule.actions
                    .map((a) => `${a.type}${a.value ? `:${a.value}` : ""}`)
                    .join(", ")}
                </p>
              </div>
              {canManage ? (
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() =>
                      run(() => toggleAutomationAction(rule.id, !rule.enabled))
                    }
                  >
                    {rule.enabled ? "Pausar" : "Activar"}
                  </Button>
                  <button
                    type="button"
                    disabled={pending}
                    className="text-xs font-medium text-error-500"
                    onClick={() => run(() => deleteAutomationAction(rule.id))}
                  >
                    Eliminar
                  </button>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

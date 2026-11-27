"use client";

import Button from "@/components/ui/button/Button";
import Label from "@/components/form/Label";
import {
  updateSlaSettingsAction,
  type SlaSettings,
} from "@/lib/sla/actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  initial: SlaSettings;
  canEdit: boolean;
};

export function SlaSettingsForm({ initial, canEdit }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    setError(null);
    setSaved(false);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await updateSlaSettingsAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <p className="text-sm text-gray-500">
        Objetivos de tiempo para chats abiertos. El inbox marca «SLA» si la 1ª
        respuesta o la resolución superan el umbral (tiempo calendario).
      </p>

      <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input
          type="checkbox"
          name="sla_enabled"
          defaultChecked={initial.enabled}
          disabled={!canEdit}
          className="h-4 w-4 rounded border-gray-300 text-brand-500"
        />
        Activar SLA
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>1ª respuesta (minutos)</Label>
          <input
            name="first_response_minutes"
            type="number"
            min={1}
            max={10080}
            defaultValue={initial.firstResponseMinutes}
            disabled={!canEdit}
            className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <div>
          <Label>Resolución (minutos)</Label>
          <input
            name="resolution_minutes"
            type="number"
            min={1}
            max={43200}
            defaultValue={initial.resolutionMinutes}
            disabled={!canEdit}
            className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <p className="mt-1 text-xs text-gray-400">
            1440 = 24h desde creación del chat
          </p>
        </div>
        <div>
          <Label>Zona horaria</Label>
          <input
            name="timezone"
            defaultValue={initial.timezone}
            disabled={!canEdit}
            placeholder="Europe/Madrid"
            className="h-10 w-full rounded-lg border border-gray-200 bg-transparent px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 pb-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              name="business_hours_only"
              defaultChecked={initial.businessHoursOnly}
              disabled={!canEdit}
              className="h-4 w-4 rounded border-gray-300 text-brand-500"
            />
            Solo horario laboral (reserva)
          </label>
        </div>
      </div>

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="text-sm text-success-500" role="status">
          Guardado.
        </p>
      ) : null}

      {canEdit ? (
        <Button size="sm" disabled={pending}>
          {pending ? "Guardando…" : "Guardar SLA"}
        </Button>
      ) : (
        <p className="text-sm text-gray-500">Solo lectura.</p>
      )}
    </form>
  );
}

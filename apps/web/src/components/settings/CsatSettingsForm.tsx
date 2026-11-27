"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { updateCsatSettingsAction } from "@/lib/csat/actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  initial: {
    enabled: boolean;
    messageTemplate: string;
    thankYouMessage: string;
  };
  canEdit: boolean;
};

export function CsatSettingsForm({ initial, canEdit }: Props) {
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
      const result = await updateCsatSettingsAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <ComponentCard title="CSAT (satisfacción)">
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        Al marcar una conversación como resuelta (dentro de la ventana 24h), se
        envía una encuesta 1–5. El cliente responde con un número.
      </p>
      <form onSubmit={onSubmit} className="space-y-5">
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input
            type="checkbox"
            name="csat_enabled"
            defaultChecked={initial.enabled}
            disabled={!canEdit}
            className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
          />
          Activar encuesta al resolver
        </label>

        <div>
          <Label>Mensaje de encuesta</Label>
          <textarea
            name="csat_message"
            defaultValue={initial.messageTemplate}
            disabled={!canEdit}
            rows={3}
            className="w-full rounded-lg border border-gray-200 bg-transparent px-3 py-2 text-sm outline-hidden focus:border-brand-300 focus:ring-2 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>

        <div>
          <Label>Mensaje de agradecimiento (reserva)</Label>
          <textarea
            name="csat_thanks"
            defaultValue={initial.thankYouMessage}
            disabled={!canEdit}
            rows={2}
            className="w-full rounded-lg border border-gray-200 bg-transparent px-3 py-2 text-sm outline-hidden focus:border-brand-300 focus:ring-2 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <p className="mt-1 text-xs text-gray-400">
            Guardado para uso futuro; la valoración se captura al responder 1–5.
          </p>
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
            {pending ? "Guardando…" : "Guardar CSAT"}
          </Button>
        ) : (
          <p className="text-sm text-gray-500">Solo lectura.</p>
        )}
      </form>
    </ComponentCard>
  );
}

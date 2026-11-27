"use client";

import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { configureEvolutionChannelAction } from "@/lib/channels/evolution-actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  channelId: string;
  channelName: string;
  webhookUrl: string;
};

export function ConfigureEvolutionForm({ channelId, channelName, webhookUrl }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const formData = new FormData(e.currentTarget);
    formData.set("channel_id", channelId);

    startTransition(async () => {
      const result = await configureEvolutionChannelAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Configurar Evolution
      </Button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
    >
      <p className="text-sm font-medium text-gray-800 dark:text-white/90">
        Evolution · {channelName}
      </p>
      <p className="text-xs text-gray-500">
        Pega en Evolution este webhook (eventos de mensajes):
      </p>
      <code className="block break-all rounded-md bg-white px-2 py-1.5 text-[11px] text-gray-700 ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700">
        {webhookUrl}
      </code>

      <div>
        <Label>Base URL *</Label>
        <Input name="base_url" placeholder="https://tu-evolution.ejemplo.com" />
      </div>
      <div>
        <Label>API key *</Label>
        <Input name="api_key" type="password" placeholder="apikey de Evolution" />
      </div>
      <div>
        <Label>Instancia *</Label>
        <Input name="instance" placeholder="nombre-instancia" />
      </div>
      <div>
        <Label>Webhook secret (opcional)</Label>
        <Input
          name="webhook_secret"
          placeholder="Si lo configuras, mándalo en header x-nf-webhook-secret"
        />
      </div>

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="text-sm text-success-500" role="status">
          Guardado. Canal activo.
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button size="sm" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
        <button
          type="button"
          className="rounded-lg px-3 py-2 text-sm text-gray-600 ring-1 ring-gray-300 dark:text-gray-300 dark:ring-gray-700"
          onClick={() => setOpen(false)}
        >
          Cerrar
        </button>
      </div>
    </form>
  );
}

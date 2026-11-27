"use client";

import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { EmbeddedSignupButton } from "@/components/channels/EmbeddedSignupButton";
import { configureCloudChannelAction } from "@/lib/channels/cloud-actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type EmbeddedConfig = {
  appId: string;
  configId: string;
  graphVersion: string;
};

type Props = {
  channelId: string;
  channelName: string;
  webhookUrl: string;
  phoneNumberId?: string | null;
  phoneE164?: string | null;
  wabaId?: string | null;
  embedded?: EmbeddedConfig | null;
};

export function ConfigureCloudForm({
  channelId,
  channelName,
  webhookUrl,
  phoneNumberId,
  phoneE164,
  wabaId,
  embedded,
}: Props) {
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
      const result = await configureCloudChannelAction(formData);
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
        Configurar Meta Cloud
      </Button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
    >
      <p className="text-sm font-medium text-gray-800 dark:text-white/90">
        Meta Cloud · {channelName}
      </p>
      <p className="text-xs text-gray-500">
        En Meta Developer → WhatsApp → Configuration, suscribe el webhook a:
      </p>
      <code className="block break-all rounded-md bg-white px-2 py-1.5 text-[11px] text-gray-700 ring-1 ring-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:ring-gray-700">
        {webhookUrl}
      </code>
      <p className="text-[11px] text-gray-400">
        Verify token = <code>META_WEBHOOK_VERIFY_TOKEN</code> del API. Campos:
        messages.
      </p>

      {embedded ? (
        <div className="rounded-lg border border-brand-200 bg-brand-50/40 p-3 dark:border-brand-500/30 dark:bg-brand-500/10">
          <p className="text-xs font-medium text-gray-700 dark:text-gray-200">
            Embedded Signup
          </p>
          <p className="mt-0.5 text-[11px] text-gray-500">
            Conecta WABA + número + token sin pegar credenciales a mano.
          </p>
          <EmbeddedSignupButton
            channelId={channelId}
            appId={embedded.appId}
            configId={embedded.configId}
            graphVersion={embedded.graphVersion}
          />
        </div>
      ) : null}

      <div>
        <Label>Phone number ID *</Label>
        <Input
          name="phone_number_id"
          defaultValue={phoneNumberId ?? ""}
          placeholder="ID del número en Meta"
        />
      </div>
      <div>
        <Label>Access token *</Label>
        <Input
          name="access_token"
          type="password"
          placeholder="Token permanente o de sistema"
        />
      </div>
      <div>
        <Label>Número E.164</Label>
        <Input
          name="phone_e164"
          defaultValue={phoneE164 ?? ""}
          placeholder="+34600111222"
        />
      </div>
      <div>
        <Label>WABA ID</Label>
        <Input
          name="waba_id"
          defaultValue={wabaId ?? ""}
          placeholder="WhatsApp Business Account ID"
        />
      </div>

      {error ? (
        <p className="text-error-500 text-xs" role="alert">
          {error}
        </p>
      ) : null}
      {saved ? (
        <p className="text-xs text-success-600">Guardado. Canal activo.</p>
      ) : null}

      <div className="flex gap-2">
        <Button size="sm" disabled={pending}>
          {pending ? "Guardando…" : "Guardar"}
        </Button>
        <button
          type="button"
          className="text-xs text-gray-500"
          onClick={() => setOpen(false)}
        >
          Cerrar
        </button>
      </div>
    </form>
  );
}

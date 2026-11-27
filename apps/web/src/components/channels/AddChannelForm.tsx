"use client";

import { WhatsAppIcon } from "@/components/common/WhatsAppIcon";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { createWhatsAppChannelAction } from "@/lib/channels/actions";
import { isUnofficialChannelType } from "@nucleoflow/shared";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

const PROVIDERS = [
  {
    value: "whatsapp_cloud",
    label: "Meta Cloud API (recomendado)",
    hint: "Oficial. Ideal producción.",
  },
  {
    value: "whatsapp_evolution",
    label: "Evolution API (BYO)",
    hint: "Instancia externa. Riesgo ban — tú asumes ToS.",
  },
  {
    value: "whatsapp_baileys",
    label: "Baileys / bridge",
    hint: "Sesión no oficial. Riesgo ban — tú asumes ToS.",
  },
] as const;

type Props = {
  termsUrl?: string;
};

export function AddChannelForm({ termsUrl }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<string>("whatsapp_cloud");
  const unofficial = isUnofficialChannelType(type);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createWhatsAppChannelAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      setType("whatsapp_cloud");
      router.refresh();
    });
  }

  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        Añadir canal
      </Button>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]"
    >
      <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-800 dark:text-white/90">
        <WhatsAppIcon size={24} alt="" />
        Nuevo canal WhatsApp
      </h3>

      <div className="mb-4 space-y-2">
        <Label>Proveedor</Label>
        {PROVIDERS.map((p) => (
          <label
            key={p.value}
            className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${
              type === p.value
                ? "border-brand-500 bg-brand-50/50 dark:bg-brand-500/10"
                : "border-gray-200 dark:border-gray-800"
            }`}
          >
            <input
              type="radio"
              name="type"
              value={p.value}
              checked={type === p.value}
              onChange={() => setType(p.value)}
              className="mt-1"
            />
            <WhatsAppIcon size={20} alt="" className="mt-0.5" />
            <span>
              <span className="font-medium text-gray-800 dark:text-white/90">
                {p.label}
              </span>
              <span className="mt-0.5 block text-xs text-gray-500">{p.hint}</span>
            </span>
          </label>
        ))}
      </div>

      {unofficial ? (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="font-medium">Aviso de riesgo</p>
          <p className="mt-1">
            Los canales no oficiales pueden vulnerar los términos de WhatsApp/Meta
            y provocar bloqueo del número. Al continuar, tu organización asume ese
            riesgo según los{" "}
            {termsUrl ? (
              <a
                href={termsUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium underline underline-offset-2"
              >
                Términos §4
              </a>
            ) : (
              "Términos §4"
            )}
            .
          </p>
          <label className="mt-3 flex items-start gap-2">
            <input type="checkbox" name="accept_risk" className="mt-0.5" />
            <span>Entiendo y acepto el riesgo de ban / ToS (Términos §4).</span>
          </label>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label>Nombre *</Label>
          <Input name="name" placeholder="Ej. Ventas principal" />
        </div>
        {type === "whatsapp_cloud" ? (
          <>
            <div>
              <Label>Phone number ID (Meta)</Label>
              <Input name="phone_number_id" placeholder="Opcional por ahora" />
            </div>
            <div>
              <Label>Número E.164</Label>
              <Input name="phone_e164" placeholder="+34600111222" />
            </div>
            <div className="sm:col-span-2">
              <Label>WABA ID</Label>
              <Input name="waba_id" placeholder="Opcional" />
            </div>
          </>
        ) : (
          <div className="sm:col-span-2">
            <Label>Número E.164 (opcional)</Label>
            <Input name="phone_e164" placeholder="+34600111222" />
            <p className="mt-1 text-xs text-gray-500">
              La conexión Evolution/Baileys (URL + API key / QR) se cablea en el
              siguiente paso de integración.
            </p>
          </div>
        )}
      </div>

      {error ? (
        <p className="text-error-500 mt-3 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex gap-3">
        <Button size="sm" disabled={pending}>
          {pending ? "Guardando…" : "Guardar canal"}
        </Button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setOpen(false);
            setType("whatsapp_cloud");
          }}
          className="rounded-lg px-4 py-3 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-300 dark:ring-gray-700"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

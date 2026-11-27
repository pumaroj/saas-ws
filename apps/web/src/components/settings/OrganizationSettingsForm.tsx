"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { updateOrganizationAction } from "@/lib/org/settings-actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  initial: {
    name: string;
    slug: string;
    timezone: string;
    locale: string;
    currency: string;
    countryCode: string | null;
    role: string;
  };
};

export function OrganizationSettingsForm({ initial }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const canEdit = initial.role === "owner" || initial.role === "admin";

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canEdit) return;
    setError(null);
    setSaved(false);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await updateOrganizationAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <ComponentCard title="Datos de la organización">
      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <Label>Nombre *</Label>
          <Input name="name" defaultValue={initial.name} disabled={!canEdit} />
        </div>
        <div>
          <Label>Slug</Label>
          <Input defaultValue={initial.slug} disabled />
          <p className="mt-1 text-xs text-gray-500">Identificador interno (no editable).</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label>País (ISO)</Label>
            <Input
              name="country_code"
              defaultValue={initial.countryCode ?? ""}
              placeholder="ES"
              disabled={!canEdit}
            />
          </div>
          <div>
            <Label>Zona horaria</Label>
            <Input
              name="timezone"
              defaultValue={initial.timezone}
              placeholder="Europe/Madrid"
              disabled={!canEdit}
            />
          </div>
          <div>
            <Label>Idioma</Label>
            <Input name="locale" defaultValue={initial.locale} disabled={!canEdit} />
          </div>
          <div>
            <Label>Moneda</Label>
            <Input name="currency" defaultValue={initial.currency} disabled={!canEdit} />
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
            {pending ? "Guardando…" : "Guardar cambios"}
          </Button>
        ) : (
          <p className="text-sm text-gray-500">Solo lectura (tu rol: {initial.role}).</p>
        )}
      </form>
    </ComponentCard>
  );
}

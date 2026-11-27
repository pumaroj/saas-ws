"use client";

import ComponentCard from "@/components/common/ComponentCard";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Button from "@/components/ui/button/Button";
import { createContactAction } from "@/lib/contacts/actions";
import {
  exportContactsCsvAction,
  importContactsCsvAction,
} from "@/lib/contacts/csv";
import { useRouter } from "next/navigation";
import React, { useRef, useState, useTransition } from "react";

export type ContactRow = {
  id: string;
  displayName: string | null;
  phoneE164: string;
  createdAt: string;
};

type Props = {
  contacts: ContactRow[];
};

function downloadBlob(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ContactsPanel({ contacts }: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createContactAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  function onExport() {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await exportContactsCsvAction();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      downloadBlob(
        `contactos-${new Date().toISOString().slice(0, 10)}.csv`,
        result.csv,
        "text/csv;charset=utf-8",
      );
      setInfo(`Exportados ${result.count} contactos.`);
    });
  }

  function onTemplate() {
    downloadBlob(
      "contactos-plantilla.csv",
      "phone_e164,display_name\n+34600111222,Ana García\n",
      "text/csv;charset=utf-8",
    );
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const text = await file.text();
      const result = await importContactsCsvAction(text);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setInfo(
        `Import: ${result.created} nuevos · ${result.updated} actualizados · ${result.skipped} omitidos.`,
      );
      if (result.errors.length) {
        setError(result.errors.join(" · "));
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {contacts.length} contacto{contacts.length === 1 ? "" : "s"}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={onTemplate}
          >
            Plantilla CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={onExport}
          >
            Exportar
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => fileRef.current?.click()}
          >
            Importar CSV
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={onPickFile}
          />
          <Button size="sm" onClick={() => setOpen((v) => !v)}>
            {open ? "Cerrar" : "Nuevo contacto"}
          </Button>
        </div>
      </div>

      {info ? (
        <p className="text-sm text-success-500" role="status">
          {info}
        </p>
      ) : null}
      {error && !open ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}

      {open ? (
        <ComponentCard title="Añadir contacto">
          <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Nombre</Label>
              <Input name="display_name" placeholder="Ana García" />
            </div>
            <div>
              <Label>Teléfono E.164 *</Label>
              <Input name="phone_e164" placeholder="+34600111222" />
            </div>
            {error ? (
              <p className="text-error-500 text-sm sm:col-span-2" role="alert">
                {error}
              </p>
            ) : null}
            <div className="sm:col-span-2">
              <Button size="sm" disabled={pending}>
                {pending ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </form>
        </ComponentCard>
      ) : null}

      <ComponentCard title="Listado">
        {contacts.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Aún no hay contactos. Crea uno o genera una conversación demo.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs text-gray-500 dark:border-gray-800">
                  <th className="px-3 py-2 font-medium">Nombre</th>
                  <th className="px-3 py-2 font-medium">Teléfono</th>
                  <th className="px-3 py-2 font-medium">Creado</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-gray-100 dark:border-gray-800/80"
                  >
                    <td className="px-3 py-3 font-medium text-gray-800 dark:text-white/90">
                      {c.displayName || "—"}
                    </td>
                    <td className="px-3 py-3 text-gray-600 dark:text-gray-400">
                      {c.phoneE164}
                    </td>
                    <td className="px-3 py-3 text-gray-500">
                      {new Date(c.createdAt).toLocaleDateString("es")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ComponentCard>
    </div>
  );
}

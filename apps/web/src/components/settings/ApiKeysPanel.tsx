"use client";

import Button from "@/components/ui/button/Button";
import {
  createApiKeyAction,
  deleteApiKeyAction,
  revokeApiKeyAction,
  type ApiKeyRow,
} from "@/lib/api-keys/actions";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  keys: ApiKeyRow[];
  canManage: boolean;
  apiBaseUrl: string;
};

export function ApiKeysPanel({ keys, canManage, apiBaseUrl }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [scopeWrite, setScopeWrite] = useState(false);

  function run(
    fn: () => Promise<
      { ok: true; plaintext?: string } | { ok: false; error: string }
    >,
  ) {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (result.plaintext) {
        setRevealed(result.plaintext);
        setInfo("Copia la clave ahora; no se vuelve a mostrar.");
      } else {
        setInfo("Listo.");
      }
      router.refresh();
    });
  }

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    const scopes = scopeWrite ? ["read", "write"] : ["read"];
    run(() => createApiKeyAction({ name, scopes }));
    setName("");
    setScopeWrite(false);
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500">
        Autentica con{" "}
        <code className="text-xs">Authorization: Bearer bc_live_…</code> o{" "}
        <code className="text-xs">X-API-Key</code>. Base:{" "}
        <code className="text-xs">{apiBaseUrl}/api/v1</code>
      </p>
      <ul className="list-inside list-disc text-xs text-gray-400">
        <li>GET /org</li>
        <li>GET /contacts?limit=50</li>
        <li>GET /conversations?status=open&amp;limit=50</li>
      </ul>

      {canManage ? (
        <form
          onSubmit={onCreate}
          className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
        >
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Nueva API key
          </h3>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre (ej. Integración Zapier)"
            required
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <input
              type="checkbox"
              checked={scopeWrite}
              onChange={(e) => setScopeWrite(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-brand-500"
            />
            Incluir scope <code className="text-xs">write</code> (reservado)
          </label>
          <Button size="sm" disabled={pending}>
            {pending ? "Creando…" : "Crear clave"}
          </Button>
        </form>
      ) : (
        <p className="text-sm text-gray-500">Solo owner/admin.</p>
      )}

      {revealed ? (
        <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm dark:border-brand-500/30 dark:bg-brand-500/10">
          <p className="mb-1 font-medium text-gray-800 dark:text-white/90">
            Clave (cópiala)
          </p>
          <code className="break-all text-xs text-gray-700 dark:text-gray-200">
            {revealed}
          </code>
        </div>
      ) : null}

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="text-sm text-success-500" role="status">
          {info}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
        {keys.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-gray-400">
            Ninguna API key aún.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {keys.map((k) => (
              <li
                key={k.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-gray-800 dark:text-white/90">
                    {k.name}
                    {k.revokedAt ? (
                      <span className="text-error-500"> · revocada</span>
                    ) : (
                      <span className="text-success-500"> · activa</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-400">
                    {k.keyPrefix}… · scopes {k.scopes.join(", ")}
                    {k.lastUsedAt
                      ? ` · usada ${new Date(k.lastUsedAt).toLocaleString()}`
                      : " · sin uso"}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-1">
                    {!k.revokedAt ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => run(() => revokeApiKeyAction(k.id))}
                      >
                        Revocar
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => run(() => deleteApiKeyAction(k.id))}
                    >
                      Eliminar
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

"use client";

import Button from "@/components/ui/button/Button";
import { redriveOrgOutboxAction } from "@/lib/conversations/outbox";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  pendingCount: number;
  canManage: boolean;
};

export function OutboxRedrivePanel({ pendingCount, canManage }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!canManage) return null;

  return (
    <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Outbox / reintentos
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">
            {pendingCount === 0
              ? "Sin envíos pendientes o fallidos."
              : `${pendingCount} envío(s) pending/failed listos para redrive.`}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={pending || pendingCount === 0}
          onClick={() => {
            setError(null);
            setInfo(null);
            startTransition(async () => {
              const result = await redriveOrgOutboxAction();
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setInfo(`Reintentados: ${result.sent} ok, ${result.failed} fallidos.`);
              router.refresh();
            });
          }}
        >
          Reintentar envíos
        </Button>
      </div>
      {error ? (
        <p className="text-error-500 mt-2 text-xs" role="alert">
          {error}
        </p>
      ) : null}
      {info ? <p className="mt-2 text-xs text-gray-500">{info}</p> : null}
    </div>
  );
}

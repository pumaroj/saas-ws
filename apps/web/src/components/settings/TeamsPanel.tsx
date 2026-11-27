"use client";

import Button from "@/components/ui/button/Button";
import {
  createTeamAction,
  deleteTeamAction,
  setTeamMembersAction,
  type TeamRow,
} from "@/lib/teams/actions";
import type { MemberRow } from "@/lib/org/members";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  teams: TeamRow[];
  members: MemberRow[];
  canManage: boolean;
};

export function TeamsPanel({ teams, members, canManage }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMembers, setEditMembers] = useState<Set<string>>(new Set());

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    setInfo(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setInfo("Listo.");
      router.refresh();
    });
  }

  function onCreate(e: React.FormEvent) {
    e.preventDefault();
    run(() => createTeamAction({ name, description }));
    setName("");
    setDescription("");
  }

  function startEdit(team: TeamRow) {
    setEditingId(team.id);
    setEditMembers(new Set(team.memberIds));
  }

  function toggleMember(userId: string) {
    setEditMembers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-500">
        Agrupa agentes. En el inbox asigna un chat a un equipo; el round-robin
        prioriza miembros del equipo.
      </p>

      {canManage ? (
        <form
          onSubmit={onCreate}
          className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
        >
          <h3 className="text-sm font-semibold text-gray-800 dark:text-white/90">
            Nuevo equipo
          </h3>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre (ej. Soporte ES)"
            required
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción (opcional)"
            className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          <Button size="sm" disabled={pending}>
            Crear equipo
          </Button>
        </form>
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

      <div className="space-y-3">
        {teams.length === 0 ? (
          <p className="text-sm text-gray-400">Ningún equipo aún.</p>
        ) : (
          teams.map((t) => (
            <div
              key={t.id}
              className="rounded-xl border border-gray-200 p-4 dark:border-gray-800"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-800 dark:text-white/90">
                    {t.name}
                  </p>
                  <p className="text-xs text-gray-400">
                    {t.description || "Sin descripción"} · {t.memberCount}{" "}
                    miembro{t.memberCount === 1 ? "" : "s"}
                  </p>
                </div>
                {canManage ? (
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        editingId === t.id
                          ? setEditingId(null)
                          : startEdit(t)
                      }
                    >
                      {editingId === t.id ? "Cerrar" : "Miembros"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => run(() => deleteTeamAction(t.id))}
                    >
                      Eliminar
                    </Button>
                  </div>
                ) : null}
              </div>

              {editingId === t.id && canManage ? (
                <div className="mt-3 space-y-2 border-t border-gray-100 pt-3 dark:border-gray-800">
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {members
                      .filter((m) => m.status === "active")
                      .map((m) => (
                        <label
                          key={m.userId}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-gray-50 dark:hover:bg-white/5"
                        >
                          <input
                            type="checkbox"
                            checked={editMembers.has(m.userId)}
                            onChange={() => toggleMember(m.userId)}
                            className="h-3.5 w-3.5 rounded border-gray-300 text-brand-500"
                          />
                          <span className="flex-1 truncate">
                            {m.displayName || m.email || m.userId.slice(0, 8)}
                          </span>
                          <span className="text-xs text-gray-400">{m.role}</span>
                        </label>
                      ))}
                  </div>
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      run(() =>
                        setTeamMembersAction(t.id, [...editMembers]),
                      )
                    }
                  >
                    Guardar miembros
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

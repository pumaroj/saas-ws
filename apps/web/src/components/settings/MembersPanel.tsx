"use client";

import Button from "@/components/ui/button/Button";
import {
  updateAssignmentModeAction,
  type AssignmentSettings,
} from "@/lib/assignment/actions";
import {
  inviteMemberAction,
  removeMemberAction,
  updateMemberRoleAction,
  type MemberRow,
} from "@/lib/org/members";
import { ROLES } from "@nucleoflow/shared";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

type Props = {
  members: MemberRow[];
  currentUserId: string | null;
  currentRole: string;
  assignment: AssignmentSettings;
};

export function MembersPanel({
  members,
  currentUserId,
  currentRole,
  assignment,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("agent");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [assignMode, setAssignMode] = useState(assignment.mode);

  const canManage = currentRole === "owner" || currentRole === "admin";

  function run(
    fn: () => Promise<
      { ok: true; tempPassword?: string } | { ok: false; error: string }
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
      if (result.tempPassword) {
        setInfo(
          `Usuario creado. Contraseña temporal: ${result.tempPassword} (cópiala ahora; no se vuelve a mostrar).`,
        );
      } else {
        setInfo("Listo.");
      }
      router.refresh();
    });
  }

  function onInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    const inviteEmail = email;
    setEmail("");
    run(() => inviteMemberAction({ email: inviteEmail, role }));
  }

  function onSaveAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    run(() => updateAssignmentModeAction(assignMode));
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <form
          onSubmit={onSaveAssignment}
          className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
        >
          <h3 className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">
            Asignación automática
          </h3>
          <p className="mb-3 text-xs text-gray-500">
            Round-robin reparte chats nuevos entre owner/admin/agent activos. En
            el inbox también puedes pulsar «Auto-asignar».
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={assignMode}
              onChange={(e) =>
                setAssignMode(
                  e.target.value === "round_robin" ? "round_robin" : "manual",
                )
              }
              className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              <option value="manual">Manual</option>
              <option value="round_robin">Round-robin (nuevos chats)</option>
            </select>
            <Button size="sm" disabled={pending}>
              Guardar asignación
            </Button>
          </div>
        </form>
      ) : null}

      {canManage ? (
        <form
          onSubmit={onInvite}
          className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]"
        >
          <h3 className="mb-1 text-sm font-semibold text-gray-800 dark:text-white/90">
            Invitar por email
          </h3>
          <p className="mb-3 text-xs text-gray-500">
            Si no tiene cuenta, se crea sin enviar email (contraseña temporal).
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="agente@empresa.com"
              className="h-11 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-sm outline-hidden focus:border-brand-300 focus:ring-3 focus:ring-brand-500/15 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              required
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
            >
              {ROLES.filter((r) => r !== "owner" || currentRole === "owner").map(
                (r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ),
              )}
            </select>
            <Button size="sm" disabled={pending || !email.trim()}>
              Invitar
            </Button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-gray-500">
          Solo owner/admin pueden invitar o cambiar roles.
        </p>
      )}

      {error ? (
        <p className="text-error-500 text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {info ? (
        <p className="text-sm text-success-600 dark:text-success-400" role="status">
          {info}
        </p>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs text-gray-500 uppercase dark:bg-white/[0.03]">
            <tr>
              <th className="px-4 py-3 font-medium">Miembro</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium" />
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const isYou = m.userId === currentUserId;
              const isOwnerRow = m.role === "owner";
              return (
                <tr
                  key={m.membershipId}
                  className="border-t border-gray-100 dark:border-gray-800"
                >
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800 dark:text-white/90">
                      {m.displayName || m.email || "Usuario"}
                      {isYou ? (
                        <span className="ml-2 text-xs font-normal text-brand-600">
                          tú
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-gray-500">{m.email ?? "—"}</p>
                  </td>
                  <td className="px-4 py-3">
                    {canManage && !isOwnerRow ? (
                      <select
                        value={m.role}
                        disabled={pending}
                        onChange={(e) =>
                          run(() =>
                            updateMemberRoleAction({
                              membershipId: m.membershipId,
                              role: e.target.value,
                            }),
                          )
                        }
                        className="h-9 rounded-lg border border-gray-300 bg-transparent px-2 text-sm dark:border-gray-700 dark:text-white/90"
                      >
                        {ROLES.filter(
                          (r) => r !== "owner" || currentRole === "owner",
                        ).map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="capitalize text-gray-700 dark:text-gray-300">
                        {m.role}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize text-gray-500">
                    {m.status}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canManage && !isOwnerRow && !isYou ? (
                      <button
                        type="button"
                        disabled={pending}
                        className="text-xs font-medium text-error-500 hover:underline"
                        onClick={() =>
                          run(() => removeMemberAction(m.membershipId))
                        }
                      >
                        Quitar
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {members.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-8 text-center text-sm text-gray-500"
                >
                  Sin miembros.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState, useTransition } from "react";
import { Dropdown } from "../ui/dropdown/Dropdown";
import { DropdownItem } from "../ui/dropdown/DropdownItem";
import {
  getInboxNotificationSummary,
  type InboxNotification,
  type InboxNotificationSummary,
} from "@/lib/notifications/queries";

function formatWhen(iso: string | null) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("es", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "short",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function kindDot(kind: InboxNotification["kind"]) {
  if (kind === "outbox") return "bg-error-500";
  if (kind === "unassigned") return "bg-warning-500";
  return "bg-brand-500";
}

export default function NotificationDropdown() {
  const [isOpen, setIsOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [summary, setSummary] = useState<InboxNotificationSummary | null>(null);

  const load = useCallback(() => {
    startTransition(async () => {
      const data = await getInboxNotificationSummary();
      setSummary(data);
    });
  }, []);

  useEffect(() => {
    load();
    const id = window.setInterval(load, 60_000);
    return () => window.clearInterval(id);
  }, [load]);

  function toggleDropdown() {
    setIsOpen((v) => {
      const next = !v;
      if (next) load();
      return next;
    });
  }

  function closeDropdown() {
    setIsOpen(false);
  }

  const alertCount =
    (summary?.unreadConversations ?? 0) +
    (summary?.failedOutbox ? 1 : 0) +
    (summary?.unassignedOpen ? 1 : 0);
  const notifying = alertCount > 0;

  return (
    <div className="relative">
      <button
        type="button"
        className="dropdown-toggle relative flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white"
        onClick={toggleDropdown}
        aria-label="Notificaciones"
      >
        <span
          className={`absolute top-0.5 right-0 z-10 h-2 w-2 rounded-full bg-brand-500 ${
            !notifying ? "hidden" : "flex"
          }`}
        >
          <span className="bg-brand-500 absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" />
        </span>
        {(summary?.unreadTotal ?? 0) > 0 ? (
          <span className="bg-brand-500 absolute -top-1 -right-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white">
            {summary!.unreadTotal > 99 ? "99+" : summary!.unreadTotal}
          </span>
        ) : null}
        <svg
          className="fill-current"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M10.75 2.29248C10.75 1.87827 10.4143 1.54248 10 1.54248C9.58583 1.54248 9.25004 1.87827 9.25004 2.29248V2.83613C6.08266 3.20733 3.62504 5.9004 3.62504 9.16748V14.4591H3.33337C2.91916 14.4591 2.58337 14.7949 2.58337 15.2091C2.58337 15.6234 2.91916 15.9591 3.33337 15.9591H4.37504H15.625H16.6667C17.0809 15.9591 17.4167 15.6234 17.4167 15.2091C17.4167 14.7949 17.0809 14.4591 16.6667 14.4591H16.375V9.16748C16.375 5.9004 13.9174 3.20733 10.75 2.83613V2.29248ZM14.875 14.4591V9.16748C14.875 6.47509 12.6924 4.29248 10 4.29248C7.30765 4.29248 5.12504 6.47509 5.12504 9.16748V14.4591H14.875ZM8.00004 17.7085C8.00004 18.1228 8.33583 18.4585 8.75004 18.4585H11.25C11.6643 18.4585 12 18.1228 12 17.7085C12 17.2943 11.6643 16.9585 11.25 16.9585H8.75004C8.33583 16.9585 8.00004 17.2943 8.00004 17.7085Z"
            fill="currentColor"
          />
        </svg>
      </button>
      <Dropdown
        isOpen={isOpen}
        onClose={closeDropdown}
        className="shadow-theme-lg dark:bg-gray-dark absolute -right-[240px] mt-[17px] flex h-[480px] w-[350px] flex-col rounded-2xl border border-gray-200 bg-white p-3 sm:w-[361px] lg:right-0 dark:border-gray-800"
      >
        <div className="mb-3 flex items-center justify-between border-b border-gray-100 pb-3 dark:border-gray-700">
          <h5 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
            Notificaciones
          </h5>
          <button
            type="button"
            onClick={toggleDropdown}
            className="dropdown-toggle text-gray-500 transition hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        <ul className="custom-scrollbar flex h-auto flex-col overflow-y-auto">
          {pending && !summary ? (
            <li className="px-3 py-6 text-center text-sm text-gray-400">
              Cargando…
            </li>
          ) : null}

          {summary && summary.items.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-gray-400">
              Sin avisos. Inbox al día.
            </li>
          ) : null}

          {summary?.items.map((item) => (
            <li key={item.id}>
              <DropdownItem
                tag="a"
                href={item.href}
                onItemClick={closeDropdown}
                className="flex gap-3 rounded-lg border-b border-gray-100 p-3 px-4.5 py-3 hover:bg-gray-100 dark:border-gray-800 dark:hover:bg-white/5"
              >
                <span
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${kindDot(item.kind)}`}
                />
                <span className="block min-w-0">
                  <span className="text-theme-sm mb-0.5 block font-medium text-gray-800 dark:text-white/90">
                    {item.title}
                  </span>
                  <span className="text-theme-sm block truncate text-gray-500 dark:text-gray-400">
                    {item.body}
                  </span>
                  {item.at ? (
                    <span className="text-theme-xs mt-1 block text-gray-400">
                      {formatWhen(item.at)}
                    </span>
                  ) : null}
                </span>
              </DropdownItem>
            </li>
          ))}
        </ul>

        <Link
          href="/conversations"
          onClick={closeDropdown}
          className="mt-3 block rounded-lg border border-gray-300 bg-white px-4 py-2 text-center text-sm font-medium text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"
        >
          Ir al inbox
        </Link>
      </Dropdown>
    </div>
  );
}

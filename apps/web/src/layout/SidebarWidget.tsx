import Link from "next/link";
import React from "react";

export default function SidebarWidget() {
  return (
    <div className="pb-8">
      <div className="mx-auto rounded-2xl bg-gray-50 px-4 py-4 dark:bg-white/[0.03]">
        <p className="mb-1 text-xs font-medium tracking-wide text-gray-400 uppercase">
          WhatsApp
        </p>
        <h3 className="mb-1 font-semibold text-gray-900 dark:text-white">
          Conecta un canal
        </h3>
        <p className="text-theme-sm mb-3 text-gray-500 dark:text-gray-400">
          Meta Cloud (recomendado) o Evolution BYO.
        </p>
        <Link
          href="/channels"
          className="text-theme-sm font-medium text-brand-500 hover:text-brand-600"
        >
          Ir a canales →
        </Link>
      </div>
    </div>
  );
}

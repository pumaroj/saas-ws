"use client";

import { BrandLogo } from "@/components/common/BrandLogo";
import { createOrganizationAction } from "@/lib/org/actions";
import { ArrowRightIcon } from "@/icons";
import { useRouter } from "next/navigation";
import React, { useState, useTransition } from "react";

export default function OnboardingForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createOrganizationAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/conversations");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="rounded-2xl bg-white px-7 py-9 shadow-[0_12px_40px_rgba(16,24,40,0.08)] dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10 sm:px-9">
        <div className="mb-8 flex flex-col items-center gap-3">
          <BrandLogo size={88} priority />
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Nombre de tu negocio
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-5">
          <div className="overflow-hidden rounded-xl bg-brand-50/80 ring-1 ring-brand-100 dark:bg-white/[0.03] dark:ring-white/10">
            <label className="block px-4 py-3.5">
              <input
                name="name"
                type="text"
                required
                placeholder="Ej. Café Norte"
                className="w-full border-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500"
              />
            </label>
          </div>

          {error ? (
            <p className="text-error-500 text-sm" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            <span>{pending ? "Creando…" : "Continuar al panel"}</span>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition group-hover:bg-white/25">
              <ArrowRightIcon className="h-3.5 w-3.5 fill-white" />
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

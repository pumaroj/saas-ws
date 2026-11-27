import { BrandLogo } from "@/components/common/BrandLogo";
import { ArrowRightIcon, UserIcon } from "@/icons";
import Link from "next/link";
import React from "react";

export default function ResetPasswordForm() {
  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="rounded-2xl bg-white px-7 py-9 shadow-[0_12px_40px_rgba(16,24,40,0.08)] dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10 sm:px-9">
        <div className="mb-8 flex flex-col items-center gap-3">
          <BrandLogo size={88} priority />
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Te enviaremos un enlace para restablecer tu contraseña
          </p>
        </div>

        <form className="space-y-5">
          <div className="overflow-hidden rounded-xl bg-brand-50/80 ring-1 ring-brand-100 dark:bg-white/[0.03] dark:ring-white/10">
            <label className="flex items-center gap-3 px-4 py-3.5">
              <UserIcon className="h-5 w-5 shrink-0 text-gray-400 dark:text-gray-500" />
              <input
                type="email"
                id="email"
                name="email"
                placeholder="Email"
                className="w-full border-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500"
              />
            </label>
          </div>

          <button
            type="submit"
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            <span>Enviar enlace</span>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition group-hover:bg-white/25">
              <ArrowRightIcon className="h-3.5 w-3.5 fill-white" />
            </span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          ¿La recordaste?{" "}
          <Link
            href="/signin"
            className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Volver a entrar
          </Link>
        </p>
      </div>
    </div>
  );
}

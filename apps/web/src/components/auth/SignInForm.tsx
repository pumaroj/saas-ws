"use client";

import Checkbox from "@/components/form/input/Checkbox";
import { createClient } from "@/lib/supabase/client";
import { ArrowRightIcon, EyeCloseIcon, EyeIcon, LockIcon, UserIcon } from "@/icons";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useState } from "react";

export default function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [isChecked, setIsChecked] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      const next = searchParams.get("next") || "/";
      router.push(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="rounded-2xl bg-white px-7 py-9 shadow-[0_12px_40px_rgba(16,24,40,0.08)] dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10 sm:px-9">
        <div className="mb-8 flex justify-center">
          {/* Native img keeps GIF animation (next/image can freeze frames). */}
          <img
            src="/images/brand/animate-logo.gif"
            alt="nucleoflow"
            width={120}
            height={120}
            className="h-[120px] w-[120px] object-contain"
            decoding="async"
          />
        </div>

        <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
          <div className="overflow-hidden rounded-xl bg-brand-50/80 ring-1 ring-brand-100 dark:bg-white/[0.03] dark:ring-white/10">
            <label className="flex items-center gap-3 px-4 py-3.5">
              <UserIcon className="h-5 w-5 shrink-0 text-gray-400 dark:text-gray-500" />
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="Email"
                className="w-full border-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500"
              />
            </label>
            <div className="h-px bg-brand-100/90 dark:bg-white/10" />
            <label className="flex items-center gap-3 px-4 py-3.5">
              <LockIcon className="h-5 w-5 shrink-0 text-gray-400 dark:text-gray-500" />
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                placeholder="Contraseña"
                className="w-full border-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="shrink-0 text-gray-400 transition hover:text-gray-600 dark:hover:text-gray-300"
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              >
                {showPassword ? (
                  <EyeIcon className="fill-current" />
                ) : (
                  <EyeCloseIcon className="fill-current" />
                )}
              </button>
            </label>
          </div>

          <div className="flex items-center justify-between gap-3 px-0.5">
            <div className="flex items-center gap-2">
              <Checkbox checked={isChecked} onChange={setIsChecked} />
              <span className="text-xs text-gray-500 dark:text-gray-400">
                Mantener sesión
              </span>
            </div>
            <Link
              href="/reset-password"
              className="text-xs text-gray-500 transition hover:text-brand-600 dark:text-gray-400 dark:hover:text-brand-400"
            >
              ¿Olvidaste la contraseña?
            </Link>
          </div>

          {error ? (
            <p className="text-error-500 text-sm" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            <span>{loading ? "Entrando…" : "Entrar"}</span>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition group-hover:bg-white/25">
              <ArrowRightIcon className="h-3.5 w-3.5 fill-white" />
            </span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          ¿No tienes cuenta?{" "}
          <Link
            href="/signup"
            className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Crear cuenta
          </Link>
        </p>
      </div>
    </div>
  );
}

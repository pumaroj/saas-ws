"use client";

import Checkbox from "@/components/form/input/Checkbox";
import { BrandLogo } from "@/components/common/BrandLogo";
import { signUpWithPasswordAction } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/client";
import { ArrowRightIcon, EyeCloseIcon, EyeIcon, LockIcon, UserIcon } from "@/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export default function SignUpForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!isChecked) {
      setError("Debes aceptar los términos para continuar.");
      return;
    }

    setLoading(true);
    const form = new FormData(e.currentTarget);
    const fname = String(form.get("fname") ?? "").trim();
    const lname = String(form.get("lname") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const displayName = [fname, lname].filter(Boolean).join(" ");

    try {
      const created = await signUpWithPasswordAction({
        email,
        password,
        displayName: displayName || undefined,
      });

      if (!created.ok) {
        setError(created.error);
        return;
      }

      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la cuenta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="rounded-2xl bg-white px-7 py-9 shadow-[0_12px_40px_rgba(16,24,40,0.08)] dark:bg-gray-900 dark:shadow-none dark:ring-1 dark:ring-white/10 sm:px-9">
        <div className="mb-8 flex flex-col items-center gap-3">
          <BrandLogo size={88} priority />
          <p className="text-center text-sm text-gray-500 dark:text-gray-400">
            Crea tu cuenta para empezar
          </p>
        </div>

        <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
          <div className="overflow-hidden rounded-xl bg-brand-50/80 ring-1 ring-brand-100 dark:bg-white/[0.03] dark:ring-white/10">
            <div className="grid grid-cols-2 divide-x divide-brand-100/90 dark:divide-white/10">
              <label className="px-3 py-3.5">
                <input
                  name="fname"
                  type="text"
                  required
                  placeholder="Nombre"
                  className="w-full border-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500"
                />
              </label>
              <label className="px-3 py-3.5">
                <input
                  name="lname"
                  type="text"
                  required
                  placeholder="Apellido"
                  className="w-full border-0 bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400 dark:text-white/90 dark:placeholder:text-gray-500"
                />
              </label>
            </div>
            <div className="h-px bg-brand-100/90 dark:bg-white/10" />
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
                autoComplete="new-password"
                required
                placeholder="Contraseña (mín. 6)"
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

          <div className="flex items-start gap-2 px-0.5">
            <Checkbox checked={isChecked} onChange={setIsChecked} />
            <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">
              Acepto los términos y la política de privacidad.
            </p>
          </div>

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

          <button
            type="submit"
            disabled={loading}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-brand-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50"
          >
            <span>{loading ? "Creando…" : "Crear cuenta"}</span>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition group-hover:bg-white/25">
              <ArrowRightIcon className="h-3.5 w-3.5 fill-white" />
            </span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
          ¿Ya tienes cuenta?{" "}
          <Link
            href="/signin"
            className="font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400"
          >
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}

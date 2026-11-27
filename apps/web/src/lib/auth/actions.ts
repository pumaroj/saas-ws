"use server";

import { createAdminClient } from "@/lib/supabase/admin";

export type SignUpResult =
  | { ok: true }
  | { ok: false; error: string };

function mapAuthError(message: string): string {
  const msg = message.toLowerCase();
  if (msg.includes("rate limit")) {
    return "Rate limit de Supabase por intentos previos. Espera 15–60 min o usa otro email. No es confirmación de email: faltaba/ falía la service_role JWT.";
  }
  if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
    return "Ese email ya tiene cuenta. Usa Entrar.";
  }
  if (msg.includes("legacy") || msg.includes("eyj") || msg.includes("service_role")) {
    return message;
  }
  if (msg.includes("invalid") && msg.includes("email")) {
    return "Supabase rechazó el email. Revisa que SUPABASE_SERVICE_ROLE_KEY sea la legacy service_role (eyJ…).";
  }
  return message;
}

/**
 * Creates user with Admin API + email_confirm — does NOT send any email.
 */
export async function signUpWithPasswordAction(input: {
  email: string;
  password: string;
  displayName?: string;
}): Promise<SignUpResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!email.includes("@") || email.length < 5) {
    return { ok: false, error: "Email no válido." };
  }
  if (password.length < 6) {
    return { ok: false, error: "La contraseña debe tener al menos 6 caracteres." };
  }

  try {
    const admin = createAdminClient();
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        display_name: input.displayName || undefined,
        locale: "es",
      },
    });

    if (error) {
      return { ok: false, error: mapAuthError(error.message) };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? mapAuthError(err.message) : "No se pudo crear la cuenta",
    };
  }
}

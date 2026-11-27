import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { Metadata } from "next";

import React from "react";

export const metadata: Metadata = {
  title: "Restablecer contraseña | nucleoflow",
  description: "Recupera el acceso a tu cuenta de nucleoflow",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}

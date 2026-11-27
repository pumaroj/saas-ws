import SignUpForm from "@/components/auth/SignUpForm";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Crear cuenta | nucleoflow",
  description: "Crea tu cuenta en nucleoflow",
};

export default function SignUp() {
  return <SignUpForm />;
}

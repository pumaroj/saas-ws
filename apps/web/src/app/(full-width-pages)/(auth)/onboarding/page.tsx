import OnboardingForm from "@/components/auth/OnboardingForm";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Configura tu negocio | nucleoflow",
  description: "Crea tu organización en nucleoflow",
};

export default function OnboardingPage() {
  return <OnboardingForm />;
}

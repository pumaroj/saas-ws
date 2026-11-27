import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import "./globals.css";

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-sans-var",
  display: "swap",
});

const serif = Lora({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-serif-var",
  display: "swap",
});

export const metadata: Metadata = {
  title: "nucleoflow — Conversaciones que cierran",
  description:
    "Atiende, vende y acompaña en un solo lugar. Menos ruido, más claridad para tu equipo.",
  icons: {
    icon: "/images/brand/nucleo-flow-logo.webp",
    apple: "/images/brand/nucleo-flow-logo.webp",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${sans.variable} ${serif.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}

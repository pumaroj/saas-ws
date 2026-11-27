import { ThemeProvider } from "@/context/ThemeContext";
import React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <div className="relative flex min-h-screen w-full items-center justify-center bg-[#f4f6f8] px-4 py-10 dark:bg-gray-950">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.45] dark:opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 10%, rgba(45,189,26,0.08), transparent 42%), radial-gradient(circle at 80% 90%, rgba(45,189,26,0.06), transparent 40%)",
          }}
          aria-hidden
        />
        <div className="relative z-10 w-full">{children}</div>
      </div>
    </ThemeProvider>
  );
}

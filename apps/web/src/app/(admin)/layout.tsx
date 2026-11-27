import AdminShell from "@/layout/AdminShell";
import React from "react";

/** Authenticated panel — always dynamic (session + org). */
export const dynamic = "force-dynamic";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}

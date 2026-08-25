import type { Metadata } from "next";
import { AdminShell } from "@/components/kronos/admin-shell";

export const metadata: Metadata = {
  title: "Painel",
};

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <AdminShell>{children}</AdminShell>;
}

import type { ReactNode } from "react";
import { requireSuperAdmin } from "@/lib/auth/session";
import { AdminShell } from "@/modules/admin/components/AdminShell";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireSuperAdmin("/admin");
  return <AdminShell userName={user.fullName || "Administrator"}>{children}</AdminShell>;
}

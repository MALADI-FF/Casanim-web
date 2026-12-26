import type { ReactNode } from "react";
import { requireSuperAdmin } from "@/lib/auth/session";
import { getAttention } from "@/modules/admin/data/overview";
import { AdminShell } from "@/modules/admin/components/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Server-side authorisation (the middleware is only the first gate).
  const user = await requireSuperAdmin("/admin");
  const attention = (await getAttention()).reduce((s, a) => s + (a.count ?? 0), 0);
  return <AdminShell userName={user.fullName || user.email || "Administrator"} attention={attention}>{children}</AdminShell>;
}

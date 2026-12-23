import type { ReactNode } from "react";
import { requirePartner } from "@/lib/auth/session";
import { getPartnerMemberships } from "@/modules/partner/data/context";
import { PartnerShell } from "@/modules/partner/components/PartnerShell";

export default async function PartnerLayout({ children }: { children: ReactNode }) {
  const user = await requirePartner("/partner");
  const memberships = await getPartnerMemberships(user.id);
  return <PartnerShell userName={user.fullName || "Partner"} memberships={memberships}>{children}</PartnerShell>;
}

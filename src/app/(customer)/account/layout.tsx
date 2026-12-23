import type { ReactNode } from "react";
import type { Metadata } from "next";
import { requireCustomer } from "@/lib/auth/session";
import { AccountNav } from "@/modules/customer/components/account/AccountNav";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/**
 * Server-side gate for every /account page. The middleware already redirects anonymous visitors and
 * non-customers; this re-checks on the server so the guard never depends on one layer alone.
 */
export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await requireCustomer("/account");
  const notifications = await safeCall(() => getRepository().listNotifications(user.id, 50));
  const unread = notifications.ok ? notifications.data.filter((n) => !n.readAt).length : 0;

  return (
    <div className="cz-container cz-account">
      <AccountNav unread={unread} />
      <div className="cz-stack cz-stack--lg" style={{ minWidth: 0 }}>
        {children}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  CreditCard,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  Lock,
  ShieldAlert,
  Star,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { MessageKey } from "../../i18n";
import { useT } from "../../i18n/provider";

const ITEMS: { href: string; label: MessageKey; icon: LucideIcon; exact?: boolean }[] = [
  { href: "/account", label: "account.nav.overview", icon: LayoutDashboard, exact: true },
  { href: "/account/bookings", label: "account.nav.bookings", icon: CalendarDays },
  { href: "/account/payments", label: "account.nav.payments", icon: CreditCard },
  { href: "/account/notifications", label: "account.nav.notifications", icon: Bell },
  { href: "/account/favourites", label: "account.nav.favourites", icon: Heart },
  { href: "/account/reviews", label: "account.nav.reviews", icon: Star },
  { href: "/account/penalties", label: "account.nav.penalties", icon: ShieldAlert },
  { href: "/account/profile", label: "account.nav.profile", icon: UserRound },
  { href: "/account/security", label: "account.nav.security", icon: Lock },
  { href: "/support", label: "account.nav.support", icon: LifeBuoy },
];

export function AccountNav({ unread }: { unread: number }) {
  const { t } = useT();
  const pathname = usePathname();
  return (
    <nav className="cz-sidenav" aria-label={t("account.nav.label")}>
      {ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={18} aria-hidden /> {t(label)}
            {href === "/account/notifications" && unread > 0 && <span className="cz-count">{unread}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

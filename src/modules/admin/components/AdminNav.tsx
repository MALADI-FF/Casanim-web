"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, BadgeCheck, Banknote, Bell, CalendarClock, CalendarDays, FileClock, Handshake, Headset,
  LayoutDashboard, MessageSquareWarning, Settings2, ShieldCheck, Tag, Trophy, Users,
} from "lucide-react";

const groups = [
  { label: "OPERATIONS", items: [
    { label: "Overview", href: "/admin", icon: LayoutDashboard },
    { label: "Bookings", href: "/admin/bookings", icon: CalendarDays },
    { label: "Notifications", href: "/admin/notifications", icon: Bell, badge: true },
  ] },
  { label: "SUPPLY", items: [
    { label: "Facilities", href: "/admin/facilities", icon: BadgeCheck },
    { label: "Pitches", href: "/admin/pitches", icon: Trophy },
    { label: "Pricing", href: "/admin/pricing", icon: Tag },
    { label: "Availability", href: "/admin/availability", icon: CalendarClock },
    { label: "Partners", href: "/admin/partners", icon: Handshake },
    { label: "Performance", href: "/admin/performance", icon: Activity },
  ] },
  { label: "PEOPLE", items: [
    { label: "Customers", href: "/admin/customers", icon: Users },
    { label: "Reviews", href: "/admin/reviews", icon: MessageSquareWarning },
    { label: "Disputes", href: "/admin/disputes", icon: ShieldCheck },
    { label: "Support", href: "/admin/support", icon: Headset },
  ] },
  { label: "BUSINESS", items: [
    { label: "Finance", href: "/admin/finance", icon: Banknote },
    { label: "Audit log", href: "/admin/audit-logs", icon: FileClock },
    { label: "Settings", href: "/admin/settings", icon: Settings2 },
  ] },
];

export function AdminNav({ attention }: { attention: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));
  return (
    <nav className="ca-nav" aria-label="Admin sections">
      {groups.map((g) => (
        <div key={g.label} className="ca-nav-group">
          <div className="ca-side-label">{g.label}</div>
          {g.items.map(({ label, href, icon: Icon, ...rest }) => (
            <Link key={href} href={href} className={`ca-nav-link${active(href) ? " is-active" : ""}`} aria-current={active(href) ? "page" : undefined}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {"badge" in rest && attention > 0 && <em className="ca-badge">{attention > 99 ? "99+" : attention}</em>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}


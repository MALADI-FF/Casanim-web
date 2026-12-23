import Link from "next/link";
import type { ReactNode } from "react";
import {
  Activity, BadgeCheck, Banknote, Bell, Building2, CalendarDays,
  FileClock, Headset, LayoutDashboard, MessageSquareWarning, Settings2, ShieldCheck, Users,
} from "lucide-react";

const navigation = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Bookings", href: "/admin/bookings", icon: CalendarDays },
  { label: "Partners", href: "/admin/partners", icon: Building2 },
  { label: "Facilities", href: "/admin/facilities", icon: BadgeCheck },
  { label: "Pitches", href: "/admin/pitches", icon: Building2 },
  { label: "Pricing", href: "/admin/pricing", icon: Banknote },
  { label: "Availability", href: "/admin/availability", icon: CalendarDays },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Finance", href: "/admin/finance", icon: Banknote },
  { label: "Reviews", href: "/admin/reviews", icon: MessageSquareWarning },
  { label: "Disputes", href: "/admin/disputes", icon: ShieldCheck },
  { label: "Support", href: "/admin/support", icon: Headset },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  { label: "Performance", href: "/admin/performance", icon: Activity },
  { label: "Audit log", href: "/admin/audit-logs", icon: FileClock },
  { label: "Settings", href: "/admin/settings", icon: Settings2 },
];

export function AdminShell({ children, userName }: { children: ReactNode; userName: string }) {
  return <div className="ca-shell">
    <aside className="ca-sidebar">
      <Link className="ca-brand" href="/admin"><span className="ca-brand-mark">C</span><span>CASANIM<small>CONTROL CENTER</small></span></Link>
      <div className="ca-side-label">WORKSPACE</div>
      <nav className="ca-nav">{navigation.map(({ label, href, icon: Icon }) =>
        <Link key={href} href={href} className="ca-nav-link"><Icon size={17} strokeWidth={1.8}/><span>{label}</span></Link>
      )}</nav>
      <div className="ca-sidebar-bottom"><span className="ca-live-dot"/> Platform systems online</div>
    </aside>
    <div className="ca-main">
      <header className="ca-topbar"><div><span className="ca-top-kicker">CASANIM / ADMIN</span><span className="ca-top-title">Platform management</span></div><div className="ca-user"><span className="ca-avatar">{userName.slice(0,1).toUpperCase()}</span><span><b>{userName}</b><small>Super administrator</small></span></div></header>
      <main className="ca-content">{children}</main>
    </div>
  </div>;
}

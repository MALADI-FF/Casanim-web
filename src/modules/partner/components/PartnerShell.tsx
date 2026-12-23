import Link from "next/link";
import type { ReactNode } from "react";
import { Activity, Banknote, Building2, CalendarDays, ClipboardCheck, Headset, LayoutDashboard, MessageSquare, Users } from "lucide-react";
import type { PartnerMembership } from "@/modules/partner/data/context";

export function PartnerShell({ children, userName, memberships }: { children: ReactNode; userName: string; memberships: PartnerMembership[] }) {
  const canFinance = memberships.some(m => m.member_role === "manager");
  const links = [
    { label: "Overview", href: "/partner", icon: LayoutDashboard },
    { label: "Bookings", href: "/partner/bookings", icon: CalendarDays },
    { label: "Facilities", href: "/partner/facilities", icon: Building2 },
    { label: "Pitches", href: "/partner/pitches", icon: ClipboardCheck },
    { label: "Pricing", href: "/partner/pricing", icon: Banknote },
    { label: "Availability", href: "/partner/availability", icon: CalendarDays },
    { label: "Reception / check-in", href: "/partner/check-in", icon: ClipboardCheck },
    { label: "Staff & access", href: "/partner/staff", icon: Users },
    ...(canFinance ? [{ label: "Finance", href: "/partner/finance", icon: Banknote }] : []),
    { label: "Reviews", href: "/partner/reviews", icon: MessageSquare },
    { label: "Maintenance", href: "/partner/maintenance", icon: Activity },
    { label: "Support", href: "/partner/support", icon: Headset },
  ];
  return <div className="cp-shell">
    <aside className="cp-sidebar">
      <Link href="/partner" className="cp-brand"><span className="cp-mark">C</span><span>CASANIM<small>PARTNER SPACE</small></span></Link>
      <div className="cp-nav-label">MANAGE YOUR BUSINESS</div>
      <nav className="cp-nav">{links.map(({label,href,icon:Icon})=><Link key={href} href={href} className="cp-nav-link"><Icon size={17}/><span>{label}</span></Link>)}</nav>
      <div className="cp-sidebar-foot"><span className="cp-dot"/> Partner workspace</div>
    </aside>
    <div className="cp-main">
      <header className="cp-topbar"><div><span className="cp-kicker">CASANIM / PARTNER</span><span className="cp-top-title">Facility operations</span></div><div className="cp-user"><span className="cp-avatar">{userName.slice(0,1).toUpperCase()}</span><span><b>{userName}</b><small>{memberships.some(m=>m.member_role==="manager")?"Partner manager":"Partner staff"}</small></span></div></header>
      <main className="cp-content">{children}</main>
    </div>
  </div>;
}

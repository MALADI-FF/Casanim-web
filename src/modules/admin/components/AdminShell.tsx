import Link from "next/link";
import type { ReactNode } from "react";
import { Globe, LogOut } from "lucide-react";
import { logoutAction } from "@/modules/customer/actions/auth";
import { AdminNav } from "./AdminNav";

export function AdminShell({ children, userName, attention }: { children: ReactNode; userName: string; attention: number }) {
  return (
    <div className="ca-shell">
      <aside className="ca-sidebar">
        <Link className="ca-brand" href="/admin"><span className="ca-brand-mark">C</span><span>CASANIM<small>CONTROL CENTER</small></span></Link>
        <AdminNav attention={attention} />
        <div className="ca-sidebar-bottom">
          <Link href="/" className="ca-side-foot-link"><Globe size={14} /> <span>View public website</span></Link>
          <span className="ca-foot-line"><span className="ca-live-dot" /> Signed in as super admin</span>
        </div>
      </aside>
      <div className="ca-main">
        <header className="ca-topbar">
          <div><span className="ca-top-kicker">CASANIM / ADMIN</span><span className="ca-top-title">Platform management</span></div>
          <div className="ca-user">
            <span className="ca-avatar">{userName.slice(0, 1).toUpperCase()}</span>
            <span><b>{userName}</b><small>Super administrator</small></span>
            <form action={logoutAction}><button type="submit" className="ca-icon-btn" aria-label="Sign out" title="Sign out"><LogOut size={16} /></button></form>
          </div>
        </header>
        <main className="ca-content">{children}</main>
      </div>
    </div>
  );
}

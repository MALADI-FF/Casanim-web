/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Activity, Banknote, Building2, CalendarCheck, CircleAlert, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

async function countRows(table: string, column?: string, value?: string) {
  const supabase = await createClient();
  let query = (supabase as any).from(table).select("*", { count: "exact", head: true });
  if (column && value) query = query.eq(column, value);
  const { count, error } = await query;
  if (error) return null;
  return count ?? 0;
}

export default async function AdminOverviewPage() {
  const [customers, facilities, bookings, pendingPartners, openDisputes, paidPayments] = await Promise.all([
    countRows("profiles", "role", "customer"),
    countRows("facilities", "status", "approved"),
    countRows("bookings"),
    countRows("partner_applications", "status", "submitted"),
    countRows("disputes", "status", "open"),
    countRows("payments", "status", "paid"),
  ]);
  const stats = [
    { label: "Customers", value: customers, icon: Users, foot: "Registered customer profiles" },
    { label: "Approved facilities", value: facilities, icon: Building2, foot: "Visible on the marketplace" },
    { label: "Bookings", value: bookings, icon: CalendarCheck, foot: "All booking records" },
    { label: "Paid transactions", value: paidPayments, icon: Banknote, foot: "Verified paid payment records" },
  ];
  return <div>
    <div className="ca-heading"><div><p className="ca-eyebrow">OVERVIEW</p><h1>Good to see you.</h1><p className="ca-subtitle">Here is what is happening across CASANIM today.</p></div><span className="ca-date-chip">Casablanca · MAD</span></div>
    <div className="ca-grid">{stats.map(s=><section className="ca-card" key={s.label}><div className="ca-stat-top"><span>{s.label}</span><span className="ca-stat-icon"><s.icon size={16}/></span></div><div className="ca-stat-value">{s.value === null ? "—" : s.value.toLocaleString("en-US")}</div><div className="ca-stat-foot">{s.foot}</div></section>)}</div>
    <div className="ca-two-col">
      <section className="ca-card"><div className="ca-section-head"><h2 className="ca-section-title">Needs your attention</h2><Activity size={17} color="#718078"/></div>
        <div className="ca-list">
          <div className="ca-list-item"><span><b>{pendingPartners ?? "—"}</b> partner applications awaiting review</span><Link className="ca-link" href="/admin/partners">Review</Link></div>
          <div className="ca-list-item"><span><b>{openDisputes ?? "—"}</b> open customer disputes</span><Link className="ca-link" href="/admin/disputes">Investigate</Link></div>
          <div className="ca-list-item"><span>Facility verification and listing approvals</span><Link className="ca-link" href="/admin/facilities">Open facilities</Link></div>
        </div>
      </section>
      <section className="ca-card"><div className="ca-section-head"><h2 className="ca-section-title">Platform safeguards</h2><CircleAlert size={17} color="#718078"/></div>
        <div className="ca-list">
          <div className="ca-list-item"><span>Access control</span><span className="ca-status active">RLS enabled</span></div>
          <div className="ca-list-item"><span>Payment provider</span><span className="ca-status pending">Not connected</span></div>
          <div className="ca-list-item"><span>Scheduled booking lifecycle</span><span className="ca-status pending">Needs scheduling</span></div>
        </div>
        <p className="ca-stat-foot">Payment processing and scheduled jobs remain separate integration tasks.</p>
      </section>
    </div>
  </div>;
}

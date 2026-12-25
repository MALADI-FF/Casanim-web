import "server-only";
import { cache } from "react";
import { all, byIds, count, list, num, sum, type Row } from "@/modules/admin/lib/db";
import { casablancaDayRange, dayKey } from "@/modules/admin/lib/format";

export const PENDING_APPLICATION = ["submitted", "contacted", "inspection_pending"];
/** Booking states that represent real customer demand (excludes cancelled, rejected and expired). */
export const LIVE_BOOKING = ["pending_confirmation", "confirmed", "in_progress", "completed", "under_review", "no_show"];

export interface AttentionItem {
  key: string;
  label: string;
  count: number | null;
  href: string;
  severity: "high" | "normal";
}

/** Counts of everything waiting for an administrator. All values are live database counts. */
export const getAttention = cache(async (): Promise<AttentionItem[]> => {
  const [apps, facilities, pitches, photos, disputes, tickets, urgent, review, pending, refunds] = await Promise.all([
    count("partner_applications", [{ col: "status", op: "in", value: PENDING_APPLICATION }]),
    count("facilities", [{ col: "status", op: "eq", value: "under_review" }]),
    count("pitches", [{ col: "status", op: "eq", value: "pending_approval" }]),
    count("pitch_photos", [{ col: "approval_status", op: "eq", value: "pending" }]),
    count("disputes", [{ col: "status", op: "in", value: ["open", "under_review"] }]),
    count("support_tickets", [{ col: "status", op: "in", value: ["open", "in_progress"] }]),
    count("support_tickets", [{ col: "status", op: "in", value: ["open", "in_progress"] }, { col: "priority", op: "in", value: ["high", "urgent"] }]),
    count("bookings", [{ col: "status", op: "eq", value: "under_review" }]),
    count("bookings", [{ col: "status", op: "eq", value: "pending_confirmation" }]),
    count("refunds", [{ col: "status", op: "eq", value: "pending" }]),
  ]);
  return [
    { key: "apps", label: "Partner applications awaiting a decision", count: apps, href: "/admin/partners?tab=applications", severity: "normal" },
    { key: "fac", label: "Facility approval requests", count: facilities, href: "/admin/facilities?status=under_review", severity: "normal" },
    { key: "pitch", label: "Pitch approval requests", count: pitches, href: "/admin/pitches?status=pending_approval", severity: "normal" },
    { key: "photo", label: "Pitch photos awaiting review", count: photos, href: "/admin/pitches?photos=pending", severity: "normal" },
    { key: "disp", label: "Booking disputes and appeals open", count: disputes, href: "/admin/disputes", severity: "high" },
    { key: "urgent", label: "High-priority tickets open", count: urgent, href: "/admin/support?priority=high", severity: "high" },
    { key: "tix", label: "Support tickets open (all priorities)", count: tickets, href: "/admin/support", severity: "normal" },
    { key: "rev", label: "Bookings placed under review", count: review, href: "/admin/bookings?status=under_review", severity: "high" },
    { key: "pend", label: "Booking requests awaiting partner confirmation", count: pending, href: "/admin/bookings?status=pending_confirmation", severity: "normal" },
    { key: "ref", label: "Refunds awaiting processing", count: refunds, href: "/admin/finance", severity: "high" },
  ];
});

export interface Overview {
  counts: Record<string, number | null>;
  revenue: { paid: number; commission: number; bookingValue: number; truncated: boolean; error: string | null };
  recentBookings: Row[];
  recentCustomers: Row[];
  partnerActivity: Array<{ at: string; title: string; detail: string; href: string }>;
  byDay: Array<{ label: string; value: number }>;
  byStatus: Record<string, number>;
  errors: string[];
}

export async function getOverview(): Promise<Overview> {
  const errors: string[] = [];
  const today = casablancaDayRange();
  const since = new Date(Date.now() - 13 * 86400_000).toISOString();

  const [customers, partners, activePartners, facilities, pitches, bookings, todays, pendingReq, pendingApps,
    paid, ledger, live, recentB, recentC, partnerAcc, apps, audits, last14] = await Promise.all([
    count("profiles", [{ col: "role", op: "eq", value: "customer" }]),
    count("partner_accounts"),
    count("partner_accounts", [{ col: "status", op: "eq", value: "active" }]),
    count("facilities"),
    count("pitches"),
    count("bookings"),
    count("bookings", [{ col: "starts_at", op: "gte", value: today.start }, { col: "starts_at", op: "lt", value: today.end }]),
    count("bookings", [{ col: "status", op: "eq", value: "pending_confirmation" }]),
    count("partner_applications", [{ col: "status", op: "in", value: PENDING_APPLICATION }]),
    all("payments", "amount_mad", [{ col: "status", op: "eq", value: "paid" }]),
    all("financial_ledger", "amount_mad", [{ col: "entry_type", op: "eq", value: "platform_commission" }]),
    all("bookings", "total_customer_mad", [{ col: "status", op: "in", value: LIVE_BOOKING }]),
    list("bookings", { order: { col: "created_at" }, pageSize: 6, select: "id,booking_code,status,payment_method,total_customer_mad,starts_at,pitch_id,customer_id,created_at" }),
    list("profiles", { filters: [{ col: "role", op: "eq", value: "customer" }], order: { col: "created_at" }, pageSize: 6, select: "id,full_name,email,created_at,status" }),
    list("partner_accounts", { order: { col: "created_at" }, pageSize: 4, select: "id,display_name,status,created_at" }),
    list("partner_applications", { order: { col: "created_at" }, pageSize: 4, select: "id,business_name,status,created_at" }),
    list("audit_logs", { order: { col: "created_at" }, pageSize: 4, select: "id,action,entity_type,entity_id,created_at" }),
    all("bookings", "created_at,status", [{ col: "created_at", op: "gte", value: since }]),
  ]);
  for (const r of [paid, ledger, live]) if (r.error) errors.push(r.error);
  for (const r of [recentB, recentC, partnerAcc, apps, audits]) if (r.error) errors.push(r.error);

  const [pitchMap, custMap] = await Promise.all([
    byIds("pitches", recentB.rows.map((b) => b.pitch_id), "id,name"),
    byIds("profiles", recentB.rows.map((b) => b.customer_id), "id,full_name,email"),
  ]);
  const recentBookings = recentB.rows.map((b) => ({
    ...b,
    pitch_name: pitchMap.get(b.pitch_id)?.name ?? "—",
    customer_name: custMap.get(b.customer_id)?.full_name || custMap.get(b.customer_id)?.email || "—",
  }));

  const days: Array<{ label: string; value: number }> = [];
  const perDay = new Map<string, number>();
  for (const r of last14.rows) perDay.set(dayKey(r.created_at), (perDay.get(dayKey(r.created_at)) ?? 0) + 1);
  for (let i = 13; i >= 0; i--) {
    const k = dayKey(new Date(Date.now() - i * 86400_000));
    days.push({ label: k.slice(5), value: perDay.get(k) ?? 0 });
  }
  const byStatus: Record<string, number> = {};
  for (const r of last14.rows) byStatus[String(r.status)] = (byStatus[String(r.status)] ?? 0) + 1;

  const partnerActivity = [
    ...partnerAcc.rows.map((p) => ({ at: p.created_at, title: `Partner account: ${p.display_name}`, detail: `Status ${p.status}`, href: `/admin/partners/${p.id}` })),
    ...apps.rows.map((a) => ({ at: a.created_at, title: `Application: ${a.business_name}`, detail: `Status ${String(a.status).replaceAll("_", " ")}`, href: "/admin/partners?tab=applications" })),
    ...audits.rows.map((a) => ({ at: a.created_at, title: `Admin action: ${a.action}`, detail: `${a.entity_type}`, href: "/admin/audit-logs" })),
  ].sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, 8);

  return {
    counts: { customers, partners, activePartners, facilities, pitches, bookings, todays, pendingReq, pendingApps },
    revenue: { paid: sum(paid.rows, "amount_mad"), commission: sum(ledger.rows, "amount_mad"), bookingValue: sum(live.rows, "total_customer_mad"), truncated: paid.truncated || ledger.truncated || live.truncated, error: paid.error ?? ledger.error ?? live.error },
    recentBookings,
    recentCustomers: recentC.rows,
    partnerActivity,
    byDay: days,
    byStatus,
    errors,
  };
}

export { num };

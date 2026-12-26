import Link from "next/link";
import { all, byIds, list } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, FilterBar, KeyValues, PageHeader, Pagination, Pill, Tabs } from "@/modules/admin/components/ui";
import { fmtDateTime, label } from "@/modules/admin/lib/format";
import { oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Disputes" };
const STATUSES = ["open", "under_review", "resolved", "rejected"] as const;

export default async function DisputesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const tab = param(sp, "tab") === "closed" ? "closed" : "open";
  const status = oneOf(param(sp, "status"), STATUSES);
  const res = await list("disputes", {
    filters: status ? [{ col: "status", op: "eq", value: status }] : [{ col: "status", op: "in", value: tab === "open" ? ["open", "under_review"] : ["resolved", "rejected"] }],
    search: { cols: ["description", "category"], q: param(sp, "q") },
    order: { col: "created_at", asc: tab === "open" }, page, pageSize: 15,
  });
  const bookingIds = res.rows.map((d) => d.booking_id);
  const [bookings, customers, events, admins] = await Promise.all([
    byIds("bookings", bookingIds, "id,booking_code,status,starts_at,pitch_id,checked_in_at,payment_method"),
    byIds("profiles", res.rows.map((d) => d.customer_id), "id,full_name,email"),
    bookingIds.length ? all("booking_events", "booking_id,event_type,note,created_at", [{ col: "booking_id", op: "in", value: bookingIds }]) : Promise.resolve({ rows: [] }),
    byIds("profiles", res.rows.map((d) => d.assigned_admin), "id,full_name"),
  ]);
  const pitches = await byIds("pitches", [...bookings.values()].map((b) => b.pitch_id), "id,name");

  return (
    <div>
      <PageHeader eyebrow="PEOPLE" title="Disputes and appeals" subtitle="Review the booking evidence, record a decision and the customer is notified when the case is closed." />
      <Tabs current={tab} items={[{ key: "open", label: "Open cases", href: "/admin/disputes" }, { key: "closed", label: "Closed", href: "/admin/disputes?tab=closed" }]} />
      <FilterBar action="/admin/disputes" sp={sp} fields={[{ name: "q", label: "Search", placeholder: "Category or text…" }, { name: "status", label: "Status", type: "select", options: STATUSES.map((s) => [s, label(s)]) }]} />
      {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Card><Empty title={tab === "open" ? "No open disputes" : "No closed disputes"} hint="Customer reports and appeals appear here." /></Card> : (
        <>
          {res.rows.map((d) => {
            const b = bookings.get(d.booking_id);
            const ev = events.rows.filter((e) => e.booking_id === d.booking_id).sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))).slice(0, 5);
            const closed = d.status === "resolved" || d.status === "rejected";
            return (
              <Card key={d.id} title={`${label(d.category)} · ${customers.get(d.customer_id)?.full_name || customers.get(d.customer_id)?.email || "Customer"}`} aside={<Pill value={d.status} />}>
                <p className="ca-quote">{d.description}</p>
                <div className="ca-two-col ca-tight">
                  <KeyValues items={[
                    ["Booking", b ? <Link key="b" className="ca-link" href={`/admin/bookings/${b.id}`}>{b.booking_code}</Link> : "—"],
                    ["Booking status", b ? <Pill key="s" value={b.status} /> : "—"], ["Pitch", pitches.get(b?.pitch_id)?.name ?? "—"],
                    ["Game time", b ? fmtDateTime(b.starts_at) : "—"], ["Check-in", b?.checked_in_at ? fmtDateTime(b.checked_in_at) : "Not checked in"],
                    ["Reported", fmtDateTime(d.created_at)], ["Assigned to", admins.get(d.assigned_admin)?.full_name ?? "Unassigned"],
                  ]} />
                  <div>
                    <h3 className="ca-subhead">Booking evidence (latest events)</h3>
                    {ev.length === 0 ? <p className="ca-muted">No booking events recorded.</p> : <ul className="ca-timeline">{ev.map((e, i) => <li key={i}><b>{label(e.event_type)}</b> <span className="ca-muted">· {fmtDateTime(e.created_at)}</span>{e.note && <div>{e.note}</div>}</li>)}</ul>}
                  </div>
                </div>
                {closed ? <p><b>Decision:</b> {d.resolution}</p> : (
                  <ActionForm fn="admin_update_dispute" fields={{ p_dispute_id: d.id }} submit="Save decision" tone="primary">
                    <div className="ca-form-grid">
                      <label>Status<select name="p_status" defaultValue={d.status}>{STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
                      <label className="ca-span-2">Decision / admin note (required to resolve or reject; never shown to the customer verbatim)<textarea name="p_resolution" rows={2} defaultValue={d.resolution ?? ""} /></label>
                    </div>
                  </ActionForm>
                )}
              </Card>
            );
          })}
          <Pagination page={page} total={res.count} pageSize={15} sp={sp} base="/admin/disputes" />
        </>
      )}
    </div>
  );
}

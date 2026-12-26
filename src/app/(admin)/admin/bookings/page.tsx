import Link from "next/link";
import { all, byIds, list } from "@/modules/admin/lib/db";
import { Card, Empty, ErrorBox, FilterBar, PageHeader, Pagination, Pill, Table } from "@/modules/admin/components/ui";
import { casablancaDayRange, fmtDateTime, fmtMoney } from "@/modules/admin/lib/format";
import { isoDate, isUuid, oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Bookings" };
const STATUSES = ["pending_confirmation", "confirmed", "in_progress", "completed", "no_show", "under_review", "cancelled", "rejected", "expired"] as const;
const METHODS = ["online_card", "pay_at_facility"] as const;

export default async function BookingsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const day = isoDate(param(sp, "date"));
  const range = day ? casablancaDayRange(new Date(`${day}T12:00:00Z`)) : null;

  const [facilities, facilityPitches] = await Promise.all([
    all("facilities", "id,name"),
    isUuid(param(sp, "facility")) ? all("pitches", "id", [{ col: "facility_id", op: "eq", value: param(sp, "facility") }]) : Promise.resolve(null),
  ]);
  const pitchOptions = await all("pitches", "id,name", isUuid(param(sp, "facility")) ? [{ col: "facility_id", op: "eq", value: param(sp, "facility") }] : []);

  // Customer filter: a profile id, or a name / email fragment resolved to ids.
  let customerIds: string[] | undefined;
  const cust = param(sp, "customer");
  if (isUuid(cust)) customerIds = [cust];
  else if (cust) {
    const found = await list("profiles", { select: "id", search: { cols: ["full_name", "email", "phone_e164"], q: cust }, pageSize: 50 });
    customerIds = found.rows.map((r) => r.id);
  }
  const noMatch = customerIds !== undefined && customerIds.length === 0;

  const pitchFilter = isUuid(param(sp, "pitch")) ? [param(sp, "pitch") as string] : facilityPitches ? facilityPitches.rows.map((p) => p.id) : undefined;
  const res = noMatch || (pitchFilter && pitchFilter.length === 0) ? { rows: [], count: 0, error: null } : await list("bookings", {
    select: "id,booking_code,status,payment_method,payment_status,starts_at,total_customer_mad,checked_in_at,pitch_id,customer_id,created_at",
    filters: [
      { col: "status", op: "eq", value: oneOf(param(sp, "status"), STATUSES) },
      { col: "payment_method", op: "eq", value: oneOf(param(sp, "method"), METHODS) },
      { col: "starts_at", op: "gte", value: range?.start }, { col: "starts_at", op: "lt", value: range?.end },
      { col: "pitch_id", op: "in", value: pitchFilter }, { col: "customer_id", op: "in", value: customerIds },
    ],
    search: { cols: ["booking_code"], q: param(sp, "q") },
    order: { col: "starts_at" }, page,
  });
  const [pitches, customers] = await Promise.all([
    byIds("pitches", res.rows.map((b) => b.pitch_id), "id,name,facility_id"),
    byIds("profiles", res.rows.map((b) => b.customer_id), "id,full_name,email"),
  ]);
  const facMap = new Map(facilities.rows.map((f) => [f.id, f.name]));

  return (
    <div>
      <PageHeader eyebrow="OPERATIONS" title="Bookings" subtitle="All bookings across facilities. Administrative actions follow the booking lifecycle and never alter payment records." />
      <FilterBar action="/admin/bookings" sp={sp} fields={[
        { name: "q", label: "Reference", placeholder: "CZ-…" },
        { name: "status", label: "Status", type: "select", options: STATUSES.map((s) => [s, s.replaceAll("_", " ")]) },
        { name: "date", label: "Game date", type: "date" },
        { name: "facility", label: "Facility", type: "select", options: facilities.rows.map((f) => [f.id, f.name]) },
        { name: "pitch", label: "Pitch", type: "select", options: pitchOptions.rows.map((p) => [p.id, p.name]) },
        { name: "customer", label: "Customer", placeholder: "Name, email or phone" },
        { name: "method", label: "Payment", type: "select", options: METHODS.map((m) => [m, m.replaceAll("_", " ")]) },
      ]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No bookings match" hint="Bookings appear here once customers start reserving pitches." /> : (
          <>
            <Table head={["Reference", "Customer", "Facility / pitch", "Date and time", "Price", "Payment", "Status", "Check-in"]}>
              {res.rows.map((b) => {
                const pitch = pitches.get(b.pitch_id);
                return (
                  <tr key={b.id}>
                    <td><Link className="ca-link" href={`/admin/bookings/${b.id}`}>{b.booking_code}</Link></td>
                    <td>{customers.get(b.customer_id)?.full_name || customers.get(b.customer_id)?.email || "—"}</td>
                    <td>{facMap.get(pitch?.facility_id) ?? "—"}<br /><small className="ca-muted">{pitch?.name}</small></td>
                    <td>{fmtDateTime(b.starts_at)}</td><td>{fmtMoney(b.total_customer_mad)}</td>
                    <td>{String(b.payment_method).replaceAll("_", " ")}<br /><Pill value={b.payment_status} /></td>
                    <td><Pill value={b.status} /></td><td>{b.checked_in_at ? "Checked in" : "—"}</td>
                  </tr>
                );
              })}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base="/admin/bookings" />
          </>
        )}
      </Card>
    </div>
  );
}

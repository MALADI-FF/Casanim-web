import Link from "next/link";
import { all, list, num, type Row } from "@/modules/admin/lib/db";
import { Card, Empty, ErrorBox, FilterBar, PageHeader, Pagination, Pill, Table } from "@/modules/admin/components/ui";
import { fmtDate, fmtMoney } from "@/modules/admin/lib/format";
import { oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Customers" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const res = await list("profiles", {
    select: "id,full_name,email,phone_e164,phone_verified_at,status,created_at",
    filters: [{ col: "role", op: "eq", value: "customer" }, { col: "status", op: "eq", value: oneOf(param(sp, "status"), ["active", "suspended", "pending_deletion"] as const) }],
    search: { cols: ["full_name", "email", "phone_e164"], q: param(sp, "q") },
    order: { col: "created_at" }, page,
  });
  const ids = res.rows.map((r) => r.id);
  const [bookings, incidents] = ids.length ? await Promise.all([
    all("bookings", "customer_id", [{ col: "customer_id", op: "in", value: ids }]),
    all("customer_incidents", "customer_id,status,debt_amount_mad,debt_paid_at", [{ col: "customer_id", op: "in", value: ids }]),
  ]) : [{ rows: [] }, { rows: [] }];
  const flag = param(sp, "flag");

  const rows = res.rows.map((c): Row & { bookingCount: number; active: number; debt: number } => {
    const inc = incidents.rows.filter((i) => i.customer_id === c.id);
    const active = inc.filter((i) => i.status === "active").length;
    const debt = inc.filter((i) => num(i.debt_amount_mad) > 0 && !i.debt_paid_at).reduce((s, i) => s + num(i.debt_amount_mad), 0);
    return { ...c, bookingCount: bookings.rows.filter((b) => b.customer_id === c.id).length, active, debt };
  }).filter((c) => (flag === "warned" ? c.active > 0 : flag === "debt" ? c.debt > 0 : true));

  return (
    <div>
      <PageHeader eyebrow="PEOPLE" title="Customers" subtitle="Customer accounts, reliability and outstanding penalties." />
      <FilterBar action="/admin/customers" sp={sp} fields={[
        { name: "q", label: "Search", placeholder: "Name, email or phone…" },
        { name: "status", label: "Account", type: "select", options: [["active", "Active"], ["suspended", "Suspended"], ["pending_deletion", "Pending deletion"]] },
        { name: "flag", label: "Reliability", type: "select", options: [["warned", "Active warnings (this page)"], ["debt", "Outstanding debt (this page)"]] },
      ]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : rows.length === 0 ? <Empty title="No customers match" /> : (
          <>
            <Table head={["Customer", "Phone", "Bookings", "Warnings", "Debt", "Account", "Joined"]}>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><Link className="ca-link" href={`/admin/customers/${c.id}`}>{c.full_name || "Unnamed"}</Link><br /><small className="ca-muted">{c.email}</small></td>
                  <td>{c.phone_e164 ?? "—"}{c.phone_e164 && !c.phone_verified_at && <small className="ca-muted"> (unverified)</small>}</td>
                  <td>{c.bookingCount}</td><td>{c.active || "—"}</td><td>{c.debt ? fmtMoney(c.debt) : "—"}</td>
                  <td><Pill value={c.status} /></td><td>{fmtDate(c.created_at)}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base="/admin/customers" />
          </>
        )}
      </Card>
    </div>
  );
}

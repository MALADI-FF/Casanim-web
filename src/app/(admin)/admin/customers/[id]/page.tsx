import Link from "next/link";
import { notFound } from "next/navigation";
import { all, byIds, list, num, one } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, KeyValues, Notice, PageHeader, Pill, Stat, Table } from "@/modules/admin/components/ui";
import { fmtDate, fmtDateTime, fmtMoney } from "@/modules/admin/lib/format";
import { isUuid } from "@/modules/admin/lib/params";

export async function generateMetadata() { return { title: "Customer" }; }

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { row: c, error } = await one("profiles", id);
  if (error) return <ErrorBox message={error} />;
  if (!c || c.role !== "customer") notFound();

  const [bookings, incidents, reviews, disputes] = await Promise.all([
    list("bookings", { filters: [{ col: "customer_id", op: "eq", value: id }], order: { col: "starts_at" }, pageSize: 15 }),
    all("customer_incidents", "*", [{ col: "customer_id", op: "eq", value: id }]),
    list("reviews", { filters: [{ col: "customer_id", op: "eq", value: id }], order: { col: "created_at" }, pageSize: 10 }),
    list("disputes", { filters: [{ col: "customer_id", op: "eq", value: id }], order: { col: "created_at" }, pageSize: 10 }),
  ]);
  const pitches = await byIds("pitches", [...bookings.rows.map((b) => b.pitch_id), ...reviews.rows.map((r) => r.pitch_id)], "id,name");
  const count = (s: string) => bookings.rows.filter((b) => b.status === s).length;
  const active = incidents.rows.filter((i) => i.status === "active");
  const debt = incidents.rows.filter((i) => num(i.debt_amount_mad) > 0 && !i.debt_paid_at).reduce((s, i) => s + num(i.debt_amount_mad), 0);
  const level = active.reduce((m, i) => Math.max(m, num(i.warning_level)), 0);
  const suspended = c.status === "suspended";

  return (
    <div>
      <PageHeader back={{ href: "/admin/customers", label: "Customers" }} eyebrow="CUSTOMER" title={c.full_name || "Unnamed customer"} subtitle={c.email ?? undefined} actions={<Pill value={c.status} />} />
      <div className="ca-grid ca-grid-4">
        <Stat label="Bookings" value={String(bookings.count)} foot={`${count("completed")} completed`} />
        <Stat label="No-shows" value={String(incidents.rows.filter((i) => i.incident_type === "no_show").length)} foot="Recorded incidents" tone={incidents.rows.some((i) => i.incident_type === "no_show") ? "warn" : undefined} />
        <Stat label="Reliability level" value={level ? `Strike ${level}/3` : "Good standing"} foot={`${active.length} active incident${active.length === 1 ? "" : "s"}`} tone={level >= 2 ? "warn" : undefined} />
        <Stat label="Outstanding debt" value={fmtMoney(debt)} foot="Unpaid incident debts" tone={debt > 0 ? "warn" : undefined} />
      </div>

      <div className="ca-two-col">
        <Card title="Profile">
          <KeyValues items={[["Email", c.email], ["Phone", c.phone_e164 ? `${c.phone_e164} ${c.phone_verified_at ? "(verified)" : "(not verified)"}` : "—"], ["Language", c.preferred_language], ["Joined", fmtDateTime(c.created_at)]]} />
        </Card>
        <Card title="Account restriction">
          {suspended ? (
            <ActionForm fn="admin_set_account_status" fields={{ p_user_id: id, p_status: "active" }} submit="Reactivate account" tone="primary" confirm="Reactivate this customer?" />
          ) : (
            <ActionForm fn="admin_set_account_status" fields={{ p_user_id: id, p_status: "suspended" }} submit="Suspend account" tone="danger" confirm="Suspend this account? The customer will no longer be able to sign in or book.">
              <label>Reason (required, stored in the audit log)<textarea name="p_reason" rows={2} required /></label>
            </ActionForm>
          )}
          <p className="ca-stat-foot">Suspension blocks sign-in and booking. Every change is audited. Administrator accounts cannot be changed here.</p>
        </Card>
      </div>

      <Card title="Reliability incidents and penalties">
        {incidents.rows.length === 0 ? <Empty title="No incidents" hint="No-shows and late cancellations appear here automatically." /> : (
          <Table head={["Date", "Type", "Strike", "Debt", "Status", "Actions"]}>
            {[...incidents.rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map((i) => (
              <tr key={i.id}>
                <td>{fmtDate(i.created_at)}</td><td>{String(i.incident_type).replaceAll("_", " ")}</td><td>{i.warning_level ?? "—"}</td>
                <td>{num(i.debt_amount_mad) > 0 ? `${fmtMoney(i.debt_amount_mad)} ${i.debt_paid_at ? "(paid)" : "(unpaid)"}` : "—"}</td>
                <td><Pill value={i.status} /></td>
                <td>{i.status === "active" && (
                  <ActionForm fn="admin_clear_incident" fields={{ p_incident_id: i.id }} submit="Clear (appeal upheld)" inline>
                    <input name="p_note" placeholder="Why is it being cleared?" required />
                  </ActionForm>
                )}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card title="Booking history" aside={<Link className="ca-link" href={`/admin/bookings?customer=${id}`}>Open in bookings</Link>}>
        {bookings.rows.length === 0 ? <Empty title="No bookings" /> : (
          <Table head={["Reference", "Pitch", "Starts", "Payment", "Status", "Check-in", "Total"]}>
            {bookings.rows.map((b) => <tr key={b.id}><td><Link className="ca-link" href={`/admin/bookings/${b.id}`}>{b.booking_code}</Link></td><td>{pitches.get(b.pitch_id)?.name ?? "—"}</td><td>{fmtDateTime(b.starts_at)}</td><td>{String(b.payment_method).replaceAll("_", " ")}</td><td><Pill value={b.status} /></td><td>{b.checked_in_at ? "Checked in" : "—"}</td><td>{fmtMoney(b.total_customer_mad)}</td></tr>)}
          </Table>
        )}
      </Card>

      <div className="ca-two-col">
        <Card title="Reviews written">
          {reviews.rows.length === 0 ? <Empty title="No reviews" /> : <ul className="ca-list">{reviews.rows.map((r) => <li className="ca-list-item" key={r.id}><span>{pitches.get(r.pitch_id)?.name ?? "Pitch"} · {r.pitch_rating}/5<br /><small className="ca-muted">{r.comment || "No comment"}</small></span><Pill value={r.status} /></li>)}</ul>}
        </Card>
        <Card title="Disputes and appeals">
          {disputes.rows.length === 0 ? <Empty title="No disputes" /> : <ul className="ca-list">{disputes.rows.map((d) => <li className="ca-list-item" key={d.id}><span>{String(d.category).replaceAll("_", " ")}<br /><small className="ca-muted">{d.description?.slice(0, 90)}</small></span><Link className="ca-link" href={`/admin/disputes?id=${d.id}`}><Pill value={d.status} /></Link></li>)}</ul>}
        </Card>
      </div>
      <Notice>Admin notes about customers are internal and are never shown to the customer.</Notice>
    </div>
  );
}

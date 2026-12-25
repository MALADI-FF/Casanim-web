import Link from "next/link";
import { notFound } from "next/navigation";
import { all, byIds, one } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, KeyValues, Notice, PageHeader, Pill, Table } from "@/modules/admin/components/ui";
import { fmtDateTime, fmtMoney, label } from "@/modules/admin/lib/format";
import { isUuid } from "@/modules/admin/lib/params";

export async function generateMetadata() { return { title: "Booking" }; }

export default async function BookingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { row: b, error } = await one("bookings", id);
  if (error) return <ErrorBox message={error} />;
  if (!b) notFound();

  const [pitch, customer, payments, refunds, events, changes, disputes, incidents] = await Promise.all([
    one("pitches", b.pitch_id, "id,name,category,facility_id"),
    one("profiles", b.customer_id, "id,full_name,email,phone_e164,status"),
    all("payments", "*", [{ col: "booking_id", op: "eq", value: id }]),
    all("refunds", "*", [{ col: "booking_id", op: "eq", value: id }]),
    all("booking_events", "*", [{ col: "booking_id", op: "eq", value: id }]),
    all("booking_change_requests", "*", [{ col: "booking_id", op: "eq", value: id }]),
    all("disputes", "id,category,description,status,created_at", [{ col: "booking_id", op: "eq", value: id }]),
    all("customer_incidents", "id,incident_type,status,warning_level", [{ col: "booking_id", op: "eq", value: id }]),
  ]);
  const facility = pitch.row ? await one("facilities", pitch.row.facility_id, "id,name,neighborhood") : { row: null };
  const actors = await byIds("profiles", events.rows.map((e) => e.actor_id), "id,full_name,role");
  const timeline = [...events.rows].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));

  const online = b.payment_method === "online_card";
  const moneyHeld = online && ["authorized", "paid", "partially_refunded"].includes(b.payment_status);
  const canCancel = ["pending_confirmation", "confirmed"].includes(b.status) && !moneyHeld;
  const canFlag = ["confirmed", "in_progress", "completed", "no_show"].includes(b.status);
  const underReview = b.status === "under_review";

  return (
    <div>
      <PageHeader back={{ href: "/admin/bookings", label: "Bookings" }} eyebrow="BOOKING" title={b.booking_code} subtitle={`${facility.row?.name ?? "Facility"} · ${pitch.row?.name ?? "Pitch"} · ${fmtDateTime(b.starts_at)}`} actions={<><Pill value={b.status} /><Pill value={b.payment_status} /></>} />
      <div className="ca-two-col">
        <Card title="Booking">
          <KeyValues items={[
            ["Customer", customer.row ? <Link key="c" className="ca-link" href={`/admin/customers/${customer.row.id}`}>{customer.row.full_name || customer.row.email}</Link> : "—"],
            ["Contact", customer.row ? `${customer.row.email ?? ""} ${customer.row.phone_e164 ?? ""}` : "—"],
            ["Pitch", pitch.row ? <Link key="p" className="ca-link" href={`/admin/pitches/${pitch.row.id}`}>{pitch.row.name} ({pitch.row.category})</Link> : "—"],
            ["Start – end", `${fmtDateTime(b.starts_at)} → ${fmtDateTime(b.ends_at)}`],
            ["Payment method", label(b.payment_method)], ["Check-in", b.checked_in_at ? fmtDateTime(b.checked_in_at) : "Not checked in"],
            ["Completed", b.completed_at ? fmtDateTime(b.completed_at) : "—"],
            ["Cancelled", b.cancelled_at ? `${fmtDateTime(b.cancelled_at)} · ${b.cancellation_reason ?? ""}` : "—"],
            ["Confirmation deadline", b.confirmation_deadline ? fmtDateTime(b.confirmation_deadline) : "—"],
            ["Policy accepted", `${b.cancellation_policy_version} · ${fmtDateTime(b.policy_accepted_at)}`],
          ]} />
        </Card>
        <Card title="Price breakdown">
          <KeyValues items={[["Pitch price", fmtMoney(b.pitch_price_mad)], ["Platform fee", fmtMoney(b.platform_fee_mad)], ["Customer total", <b key="t">{fmtMoney(b.total_customer_mad)}</b>]]} />
          <h3 className="ca-subhead">Payments</h3>
          {payments.rows.length === 0 ? <Empty title="No payment record" hint={online ? "Online payment has not been verified by a provider." : "Pay at facility: nothing is collected online."} /> : (
            <Table head={["Method", "Amount", "Status", "Provider ref", "Paid"]}>
              {payments.rows.map((p) => <tr key={p.id}><td>{label(p.method)}</td><td>{fmtMoney(p.amount_mad)}</td><td><Pill value={p.status} /></td><td>{p.provider_reference ?? "—"}</td><td>{p.paid_at ? fmtDateTime(p.paid_at) : "—"}</td></tr>)}
            </Table>
          )}
          {refunds.rows.length > 0 && (
            <><h3 className="ca-subhead">Refunds</h3><Table head={["Amount", "Status", "Reason"]}>{refunds.rows.map((r) => <tr key={r.id}><td>{fmtMoney(r.amount_mad)}</td><td><Pill value={r.status} /></td><td>{r.reason}</td></tr>)}</Table></>
          )}
        </Card>
      </div>

      <Card title="Administrative actions">
        <div className="ca-admin-actions">
          <ActionForm fn="admin_add_booking_note" fields={{ p_booking_id: id }} submit="Add note" resetOnSuccess>
            <label>Internal note (kept in the booking history)<textarea name="p_note" rows={2} required /></label>
          </ActionForm>
          {canFlag && (
            <ActionForm fn="admin_flag_booking_review" fields={{ p_booking_id: id }} submit="Place under review" confirm="Place this booking under review? The customer will be notified.">
              <label>Reason<input name="p_reason" required /></label>
            </ActionForm>
          )}
          {underReview && (
            <ActionForm fn="admin_resolve_booking_review" fields={{ p_booking_id: id }} submit="Resolve review" tone="primary" confirm="Close the review with this outcome?">
              <label>Outcome<select name="p_outcome"><option value="completed">Completed (game was played)</option><option value="no_show">No-show</option><option value="cancelled">Cancelled</option></select></label>
              <label>Decision note<input name="p_note" required /></label>
            </ActionForm>
          )}
          {canCancel && (
            <ActionForm fn="admin_cancel_booking" fields={{ p_booking_id: id }} submit="Cancel booking" tone="danger" confirm="Cancel this booking? This cannot be undone.">
              <label>Reason (shown in history)<input name="p_reason" required /></label>
            </ActionForm>
          )}
        </div>
        {moneyHeld && ["pending_confirmation", "confirmed"].includes(b.status) && <Notice tone="warn">This online booking has captured or authorised payment. It cannot be cancelled here until the refund workflow is connected, so no refund is faked.</Notice>}
        {!canCancel && !canFlag && !underReview && <p className="ca-muted">No lifecycle actions are available for a {label(b.status)} booking.</p>}
      </Card>

      <div className="ca-two-col">
        <Card title="Event history">
          {timeline.length === 0 ? <Empty title="No events recorded" /> : (
            <ul className="ca-timeline">
              {timeline.map((e) => (
                <li key={e.id}>
                  <b>{label(e.event_type)}</b> <span className="ca-muted">· {fmtDateTime(e.created_at)} · {actors.get(e.actor_id)?.full_name ?? (e.actor_id ? "User" : "System")}</span>
                  {e.new_values && <div className="ca-muted">{Object.entries(e.new_values as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join(", ")}</div>}
                  {e.note && <div>{e.note}</div>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Disputes, incidents and changes">
          {disputes.rows.length + incidents.rows.length + changes.rows.length === 0 ? <Empty title="Nothing recorded" /> : (
            <ul className="ca-list">
              {disputes.rows.map((d) => <li className="ca-list-item" key={d.id}><span>Dispute · {label(d.category)}<br /><small className="ca-muted">{d.description?.slice(0, 100)}</small></span><Link className="ca-link" href="/admin/disputes"><Pill value={d.status} /></Link></li>)}
              {incidents.rows.map((i) => <li className="ca-list-item" key={i.id}><span>Incident · {label(i.incident_type)}</span><Pill value={i.status} /></li>)}
              {changes.rows.map((c) => <li className="ca-list-item" key={c.id}><span>Change request → {fmtDateTime(c.proposed_starts_at)}</span><Pill value={c.status} /></li>)}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

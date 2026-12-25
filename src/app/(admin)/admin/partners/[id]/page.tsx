import Link from "next/link";
import { notFound } from "next/navigation";
import { all, byIds, list, num, one, sum } from "@/modules/admin/lib/db";
import { LIVE_BOOKING } from "@/modules/admin/data/overview";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, KeyValues, PageHeader, Pill, Stat, Table } from "@/modules/admin/components/ui";
import { fmtDate, fmtDateTime, fmtMoney } from "@/modules/admin/lib/format";
import { isUuid } from "@/modules/admin/lib/params";

export async function generateMetadata() { return { title: "Partner" }; }

export default async function PartnerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { row: a, error } = await one("partner_accounts", id);
  if (error) return <ErrorBox message={error} />;
  if (!a) notFound();

  const [facilities, memberships, ledger, settlements] = await Promise.all([
    all("facilities", "id,name,status,neighborhood", [{ col: "partner_account_id", op: "eq", value: id }]),
    all("partner_memberships", "*", [{ col: "partner_account_id", op: "eq", value: id }]),
    all("financial_ledger", "entry_type,amount_mad", [{ col: "partner_account_id", op: "eq", value: id }]),
    list("partner_settlements", { filters: [{ col: "partner_account_id", op: "eq", value: id }], order: { col: "period_end" }, pageSize: 6 }),
  ]);
  const facIds = facilities.rows.map((f) => f.id);
  const pitches = facIds.length ? await all("pitches", "id,facility_id,status", [{ col: "facility_id", op: "in", value: facIds }]) : { rows: [] };
  const pitchIds = pitches.rows.map((p) => p.id);
  const bookings = pitchIds.length ? await all("bookings", "id,booking_code,status,starts_at,total_customer_mad,pitch_id,payment_method", [{ col: "pitch_id", op: "in", value: pitchIds }]) : { rows: [], error: null };
  const reviews = pitchIds.length ? await all("reviews", "facility_rating,pitch_rating,status", [{ col: "pitch_id", op: "in", value: pitchIds }]) : { rows: [] };
  const [members, access] = await Promise.all([
    byIds("profiles", memberships.rows.map((m) => m.user_id), "id,full_name,email,status"),
    memberships.rows.length ? all("partner_facility_access", "membership_id,facility_id", [{ col: "membership_id", op: "in", value: memberships.rows.map((m) => m.id) }]) : Promise.resolve({ rows: [] }),
  ]);

  const by = (s: string) => bookings.rows.filter((b) => b.status === s).length;
  const total = bookings.rows.length;
  const done = by("completed"), noShow = by("no_show"), cancelled = by("cancelled");
  const rated = reviews.rows.filter((r) => r.status === "published");
  const rating = rated.length ? (rated.reduce((s, r) => s + num(r.facility_rating), 0) / rated.length).toFixed(1) : "—";
  const live = bookings.rows.filter((b) => LIVE_BOOKING.includes(b.status));
  const recent = [...bookings.rows].sort((x, y) => String(y.starts_at).localeCompare(String(x.starts_at))).slice(0, 8);
  const ledgerSum = (t: string) => sum(ledger.rows.filter((l) => l.entry_type === t), "amount_mad");

  return (
    <div>
      <PageHeader back={{ href: "/admin/partners", label: "Partners" }} eyebrow="PARTNER ACCOUNT" title={a.display_name} subtitle={a.legal_name} actions={<Pill value={a.status} />} />
      <div className="ca-grid ca-grid-4">
        <Stat label="Facilities" value={String(facilities.rows.length)} foot={`${pitches.rows.length} pitches`} />
        <Stat label="Bookings" value={String(total)} foot={`${done} completed · ${cancelled} cancelled`} />
        <Stat label="No-show rate" value={total ? `${Math.round((noShow / total) * 100)}%` : "—"} foot={`${noShow} no-shows`} />
        <Stat label="Facility rating" value={rating} foot={`${rated.length} published reviews`} />
      </div>
      <div className="ca-two-col">
        <Card title="Account control">
          <div className="ca-action-row">
            {a.status !== "active" && <ActionForm fn="admin_set_partner_status" fields={{ p_partner_id: id, p_status: "active" }} submit={a.status === "suspended" ? "Reactivate" : "Activate"} tone="primary" inline />}
            {a.status === "active" && <ActionForm fn="admin_set_partner_status" fields={{ p_partner_id: id, p_status: "suspended" }} submit="Suspend" tone="danger" confirm="Suspend this partner? Their staff will lose dashboard access." inline />}
            {a.status === "pending" && <ActionForm fn="admin_set_partner_status" fields={{ p_partner_id: id, p_status: "rejected" }} submit="Reject" tone="danger" inline />}
          </div>
          <KeyValues items={[["Contact email", a.contact_email], ["Contact phone", a.contact_phone], ["Approved", a.approved_at ? fmtDate(a.approved_at) : "Not yet"], ["Created", fmtDateTime(a.created_at)]]} />
        </Card>
        <Card title="Recorded earnings (ledger)">
          <KeyValues items={[
            ["Gross booking value", fmtMoney(ledgerSum("booking_gross"))], ["CASANIM commission", fmtMoney(ledgerSum("platform_commission"))],
            ["Partner net", fmtMoney(ledgerSum("partner_net"))], ["Paid out", fmtMoney(ledgerSum("partner_payout"))],
            ["Live booking value (bookings table)", fmtMoney(sum(live, "total_customer_mad"))],
          ]} />
          <p className="ca-stat-foot">Ledger values are recorded entries only; nothing is estimated.</p>
        </Card>
      </div>

      <Card title="Facilities">
        {facilities.rows.length === 0 ? <Empty title="No facilities" /> : (
          <Table head={["Facility", "Neighbourhood", "Status", "Pitches"]}>
            {facilities.rows.map((f) => <tr key={f.id}><td><Link className="ca-link" href={`/admin/facilities/${f.id}`}>{f.name}</Link></td><td>{f.neighborhood ?? "—"}</td><td><Pill value={f.status} /></td><td>{pitches.rows.filter((p) => p.facility_id === f.id).length}</td></tr>)}
          </Table>
        )}
      </Card>

      <Card title="Staff and permissions">
        {memberships.rows.length === 0 ? <Empty title="No staff linked to this partner" hint="Partner users and facility access are provisioned by CASANIM." /> : (
          <Table head={["Person", "Role", "Facilities", "Permissions", "Active"]}>
            {memberships.rows.map((m) => {
              const person = members.get(m.user_id);
              const perms = Object.entries((m.permissions ?? {}) as Record<string, unknown>).filter(([, v]) => v === true).map(([k]) => k.replaceAll("_", " "));
              const fac = access.rows.filter((x) => x.membership_id === m.id).map((x) => facilities.rows.find((f) => f.id === x.facility_id)?.name ?? "—");
              return <tr key={m.id}><td>{person?.full_name || person?.email || m.user_id}</td><td>{m.member_role}</td><td>{fac.join(", ") || "All / none set"}</td><td>{perms.join(", ") || "Role defaults"}</td><td>{m.is_active ? <Pill value="active" /> : <Pill value="suspended">Inactive</Pill>}</td></tr>;
            })}
          </Table>
        )}
      </Card>

      <div className="ca-two-col">
        <Card title="Recent booking activity">
          {recent.length === 0 ? <Empty title="No bookings yet" /> : (
            <Table head={["Reference", "Starts", "Status", "Total"]}>
              {recent.map((b) => <tr key={b.id}><td><Link className="ca-link" href={`/admin/bookings/${b.id}`}>{b.booking_code}</Link></td><td>{fmtDateTime(b.starts_at)}</td><td><Pill value={b.status} /></td><td>{fmtMoney(b.total_customer_mad)}</td></tr>)}
            </Table>
          )}
        </Card>
        <Card title="Settlements">
          {settlements.rows.length === 0 ? <Empty title="No settlements recorded" hint="Settlements are not generated automatically yet." /> : (
            <Table head={["Period", "Amount due", "Status"]}>
              {settlements.rows.map((s) => <tr key={s.id}><td>{fmtDate(s.period_start)} – {fmtDate(s.period_end)}</td><td>{fmtMoney(s.amount_due_mad)}</td><td><Pill value={s.status} /></td></tr>)}
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}

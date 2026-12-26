import Link from "next/link";
import { notFound } from "next/navigation";
import { all, byIds, list, num, one } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { BarChart, Card, Empty, ErrorBox, KeyValues, Notice, PageHeader, Pill, Table } from "@/modules/admin/components/ui";
import { fmtDate, fmtDateTime, fmtMoney } from "@/modules/admin/lib/format";
import { isUuid } from "@/modules/admin/lib/params";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export async function generateMetadata() { return { title: "Facility" }; }

export default async function FacilityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { row: f, error } = await one("facilities", id);
  if (error) return <ErrorBox message={error} />;
  if (!f) notFound();

  const [pitches, partner, inspections] = await Promise.all([
    all("pitches", "id,name,category,status,base_price_mad,surface_type", [{ col: "facility_id", op: "eq", value: id }]),
    one("partner_accounts", f.partner_account_id, "id,display_name,legal_name,contact_email,contact_phone,status"),
    list("facility_inspections", { filters: [{ col: "facility_id", op: "eq", value: id }], order: { col: "inspected_at" }, pageSize: 5 }),
  ]);
  const pitchIds = pitches.rows.map((p) => p.id);
  const reviews = pitchIds.length ? await list("reviews", { filters: [{ col: "pitch_id", op: "in", value: pitchIds }], order: { col: "created_at" }, pageSize: 50 }) : { rows: [], count: 0, error: null };
  const authors = await byIds("profiles", reviews.rows.map((r) => r.customer_id), "id,full_name,email");
  const published = reviews.rows.filter((r) => r.status === "published");
  const avg = (k: string) => (published.length ? (published.reduce((s, r) => s + num(r[k]), 0) / published.length).toFixed(1) : "—");
  const hours = (f.opening_hours ?? {}) as Record<string, unknown>;
  const hoursEntries = Object.entries(hours);

  return (
    <div>
      <PageHeader back={{ href: "/admin/facilities", label: "Facilities" }} eyebrow="FACILITY" title={f.name} subtitle={`${f.address}${f.neighborhood ? ` · ${f.neighborhood}` : ""}, ${f.city}`} actions={<Pill value={f.status} />} />

      <div className="ca-two-col">
        <Card title="Approval and availability on the public site">
          <p className="ca-muted">Only <b>approved</b> facilities with <b>published</b> pitches are visible to customers.</p>
          <div className="ca-action-row">
            {f.status !== "approved" && <ActionForm fn="admin_set_facility_status" fields={{ p_facility_id: id, p_status: "approved" }} submit="Approve facility" tone="primary" confirm="Approve this facility and make it eligible for the public website?" inline />}
            {f.status !== "rejected" && f.status !== "approved" && <ActionForm fn="admin_set_facility_status" fields={{ p_facility_id: id, p_status: "rejected" }} submit="Reject" tone="danger" confirm="Reject this facility?" inline />}
            {f.status === "approved" && <ActionForm fn="admin_set_facility_status" fields={{ p_facility_id: id, p_status: "suspended" }} submit="Suspend" tone="danger" confirm="Suspend this facility? It will disappear from the public website." inline />}
            {f.status === "suspended" && <ActionForm fn="admin_set_facility_status" fields={{ p_facility_id: id, p_status: "approved" }} submit="Reactivate" tone="primary" inline />}
            {f.status !== "under_review" && f.status !== "approved" && <ActionForm fn="admin_set_facility_status" fields={{ p_facility_id: id, p_status: "under_review" }} submit="Move to review" inline />}
          </div>
          <KeyValues items={[
            ["Verification", f.verification_method ? `${f.verification_method.replaceAll("_", " ")}${f.verified_at ? ` · ${fmtDate(f.verified_at)}` : ""}` : "Not verified yet"],
            ["Registered", fmtDateTime(f.created_at)],
            ["Rating (published reviews)", `Pitch ${avg("pitch_rating")} · Facility ${avg("facility_rating")} · ${published.length} review${published.length === 1 ? "" : "s"}`],
          ]} />
        </Card>
        <Card title="Partner and contact">
          {partner.row ? (
            <KeyValues items={[
              ["Partner", <Link key="p" className="ca-link" href={`/admin/partners/${partner.row.id}`}>{partner.row.display_name}</Link>],
              ["Legal name", partner.row.legal_name], ["Partner status", <Pill key="s" value={partner.row.status} />],
              ["Contact email", partner.row.contact_email], ["Contact phone", f.contact_phone ?? partner.row.contact_phone],
            ]} />
          ) : <Empty title="No partner account linked" />}
        </Card>
      </div>

      <Card title="Edit facility information">
        <ActionForm fn="admin_update_facility" fields={{ p_facility_id: id }} submit="Save changes" tone="primary">
          <div className="ca-form-grid">
            <label>Name<input name="name" defaultValue={f.name} required /></label>
            <label>Neighbourhood<input name="neighborhood" defaultValue={f.neighborhood ?? ""} /></label>
            <label>City<input name="city" defaultValue={f.city} required /></label>
            <label>Contact phone<input name="contact_phone" defaultValue={f.contact_phone ?? ""} /></label>
            <label className="ca-span-2">Address<input name="address" defaultValue={f.address} required /></label>
            <label className="ca-span-2">Description<textarea name="description" rows={3} defaultValue={f.description ?? ""} /></label>
            <label className="ca-span-2">Amenities (comma separated)<input name="amenities" defaultValue={(f.amenities ?? []).join(", ")} /></label>
          </div>
        </ActionForm>
        <p className="ca-stat-foot">Every edit is recorded in the audit log. Opening hours are managed per pitch under Availability.</p>
      </Card>

      <Card title={`Pitches (${pitches.rows.length})`}>
        {pitches.error ? <ErrorBox message={pitches.error} /> : pitches.rows.length === 0 ? <Empty title="This facility has no pitches" /> : (
          <Table head={["Pitch", "Format", "Price / hour", "Status", "Actions"]}>
            {pitches.rows.map((p) => (
              <tr key={p.id}>
                <td><Link className="ca-link" href={`/admin/pitches/${p.id}`}>{p.name}</Link></td>
                <td>{p.category}{p.category !== "5v5" && <small className="ca-muted"> · not shown publicly yet</small>}</td>
                <td>{fmtMoney(p.base_price_mad)}</td><td><Pill value={p.status} /></td>
                <td className="ca-actions">
                  {p.status !== "published" ? <ActionForm fn="admin_set_pitch_status" fields={{ p_pitch_id: p.id, p_status: "published" }} submit="Publish" tone="primary" inline /> : <ActionForm fn="admin_set_pitch_status" fields={{ p_pitch_id: p.id, p_status: "inactive" }} submit="Unpublish" confirm="Unpublish this pitch?" inline />}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <div className="ca-two-col">
        <Card title="Opening hours (facility record)">
          {hoursEntries.length === 0 ? <Empty title="No facility-level hours recorded" hint="Hours are defined per pitch in availability rules." /> : (
            <KeyValues items={hoursEntries.map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])} />
          )}
        </Card>
        <Card title="Inspections">
          {inspections.rows.length === 0 ? <Empty title="No inspections recorded" /> : (
            <ul className="ca-list">{inspections.rows.map((i) => <li className="ca-list-item" key={i.id}><span>{String(i.method).replaceAll("_", " ")} · {i.decision ?? "no decision"}<br /><small className="ca-muted">{i.notes}</small></span><span className="ca-muted">{fmtDate(i.inspected_at)}</span></li>)}</ul>
          )}
        </Card>
      </div>

      <Card title="Ratings and reviews" aside={<Link className="ca-link" href="/admin/reviews">Moderate reviews</Link>}>
        {reviews.rows.length === 0 ? <Empty title="No reviews yet" hint="Customers can review a pitch only after a completed game." /> : (
          <>
            <BarChart data={[1, 2, 3, 4, 5].map((s) => ({ label: `${s}★`, value: published.filter((r) => num(r.pitch_rating) === s).length }))} height={90} />
            <ul className="ca-list">
              {reviews.rows.slice(0, 6).map((r) => (
                <li className="ca-list-item" key={r.id}>
                  <span>{authors.get(r.customer_id)?.full_name || "Customer"} · pitch {r.pitch_rating}/5 · facility {r.facility_rating}/5<br /><small className="ca-muted">{r.comment || "No comment"}</small></span>
                  <Pill value={r.status} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <Notice>Weekly opening hours per pitch: {DAYS.join(", ")} are configured on each pitch page.</Notice>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { all, byIds, list, num, one } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, KeyValues, PageHeader, Pill, Table } from "@/modules/admin/components/ui";
import { PhotoThumb } from "@/modules/admin/components/PhotoThumb";
import { fmtDate, fmtDateTime, fmtMoney } from "@/modules/admin/lib/format";
import { isUuid } from "@/modules/admin/lib/params";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const STATUSES = ["draft", "pending_approval", "published", "maintenance", "inactive"];
const CATEGORIES = ["5v5", "7v7", "9v9", "11v11"];

export async function generateMetadata() { return { title: "Pitch" }; }

export default async function PitchDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { row: p, error } = await one("pitches", id);
  if (error) return <ErrorBox message={error} />;
  if (!p) notFound();

  const [facility, photos, pricing, rules, blocks, reviews] = await Promise.all([
    one("facilities", p.facility_id, "id,name,status,neighborhood,city"),
    all("pitch_photos", "*", [{ col: "pitch_id", op: "eq", value: id }]),
    all("pitch_pricing", "*", [{ col: "pitch_id", op: "eq", value: id }]),
    all("pitch_availability_rules", "*", [{ col: "pitch_id", op: "eq", value: id }]),
    list("pitch_blocks", { filters: [{ col: "pitch_id", op: "eq", value: id }, { col: "ends_at", op: "gte", value: new Date().toISOString() }], order: { col: "starts_at", asc: true }, pageSize: 10 }),
    list("reviews", { filters: [{ col: "pitch_id", op: "eq", value: id }], order: { col: "created_at" }, pageSize: 20 }),
  ]);
  const authors = await byIds("profiles", reviews.rows.map((r) => r.customer_id), "id,full_name");
  const published = reviews.rows.filter((r) => r.status === "published");
  const avg = published.length ? (published.reduce((s, r) => s + num(r.pitch_rating), 0) / published.length).toFixed(1) : "—";
  const sortedRules = [...rules.rows].sort((a, b) => num(a.weekday) - num(b.weekday) || String(a.opens_at).localeCompare(String(b.opens_at)));
  const now = Date.now();
  const sortedPricing = [...pricing.rows].sort((a, b) => String(b.valid_from).localeCompare(String(a.valid_from)));

  return (
    <div>
      <PageHeader back={{ href: facility.row ? `/admin/facilities/${facility.row.id}` : "/admin/pitches", label: facility.row?.name ?? "Pitches" }} eyebrow="PITCH" title={p.name} subtitle={`${p.category} · ${p.surface_type ?? "surface not set"}${p.length_m ? ` · ${p.length_m}×${p.width_m} m` : ""}`} actions={<Pill value={p.status} />} />

      <div className="ca-two-col">
        <Card title="Listing controls">
          <p className="ca-muted">Customers see this pitch only when it is <b>published</b>, its facility is <b>approved</b> and its format is 5v5.</p>
          <div className="ca-action-row">
            {STATUSES.filter((s) => s !== p.status).map((s) => (
              <ActionForm key={s} fn="admin_set_pitch_status" fields={{ p_pitch_id: id, p_status: s }} submit={s === "published" ? "Publish" : `Set ${s.replaceAll("_", " ")}`} tone={s === "published" ? "primary" : "neutral"} inline />
            ))}
          </div>
          <ActionForm fn="admin_set_pitch_category" fields={{ p_pitch_id: id }} submit="Change format" inline>
            <label className="ca-inline-label">Format
              <select name="p_category" defaultValue={p.category}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </label>
          </ActionForm>
          <KeyValues items={[
            ["Facility", facility.row ? <Link key="f" className="ca-link" href={`/admin/facilities/${facility.row.id}`}>{facility.row.name}</Link> : "—"],
            ["Facility status", facility.row ? <Pill key="s" value={facility.row.status} /> : "—"],
            ["Base price (1 h)", fmtMoney(p.base_price_mad)], ["Allowed durations", (p.available_durations_minutes ?? []).join(", ") + " min"],
            ["Average pitch rating", `${avg} (${published.length} published)`], ["Created", fmtDate(p.created_at)],
          ]} />
          {p.description && <p>{p.description}</p>}
        </Card>

        <Card title={`Photos (${photos.rows.length})`}>
          {photos.rows.length === 0 ? <Empty title="No photos uploaded" /> : (
            <div className="ca-photo-grid">
              {[...photos.rows].sort((a, b) => num(a.sort_order) - num(b.sort_order)).map((ph) => (
                <figure key={ph.id} className="ca-photo-card">
                  <PhotoThumb path={ph.storage_path} alt={ph.alt_text} />
                  <figcaption>
                    <Pill value={ph.approval_status} />{ph.is_demo && <span className="ca-muted"> demo</span>}
                    <div className="ca-action-row">
                      {ph.approval_status !== "approved" && <ActionForm fn="admin_review_pitch_photo" fields={{ p_photo_id: ph.id, p_decision: "approved" }} submit="Approve" tone="primary" inline />}
                      {ph.approval_status !== "rejected" && <ActionForm fn="admin_review_pitch_photo" fields={{ p_photo_id: ph.id, p_decision: "rejected" }} submit="Reject" tone="danger" inline />}
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="ca-two-col">
        <Card title="Pricing rules">
          {sortedPricing.length === 0 ? <Empty title="No pricing rules" hint="The base price applies." /> : (
            <Table head={["Duration", "Price", "Valid from", "Valid until", ""]}>
              {sortedPricing.map((r) => {
                const live = new Date(r.valid_from).valueOf() <= now && (!r.valid_until || new Date(r.valid_until).valueOf() > now);
                return <tr key={r.id}><td>{r.duration_minutes} min</td><td>{fmtMoney(r.price_mad)}</td><td>{fmtDate(r.valid_from)}</td><td>{r.valid_until ? fmtDate(r.valid_until) : "Open-ended"}</td><td>{live && <Pill value="active">Current</Pill>}</td></tr>;
              })}
            </Table>
          )}
        </Card>
        <Card title="Weekly opening hours">
          {sortedRules.length === 0 ? <Empty title="No availability rules" hint="The pitch cannot be booked until hours are defined." /> : (
            <Table head={["Day", "Opens", "Closes", "Slot", ""]}>
              {sortedRules.map((r) => <tr key={r.id}><td>{DAYS[num(r.weekday)]}</td><td>{String(r.opens_at).slice(0, 5)}</td><td>{String(r.closes_at).slice(0, 5)}</td><td>{r.slot_interval_minutes} min</td><td>{!r.is_active && <Pill value="inactive" />}</td></tr>)}
            </Table>
          )}
        </Card>
      </div>

      <Card title="Upcoming blocks and maintenance">
        {blocks.rows.length === 0 ? <Empty title="No upcoming blocks" /> : (
          <Table head={["From", "To", "Type", "Reason"]}>
            {blocks.rows.map((b) => <tr key={b.id}><td>{fmtDateTime(b.starts_at)}</td><td>{fmtDateTime(b.ends_at)}</td><td>{String(b.block_type).replaceAll("_", " ")}</td><td>{b.reason}</td></tr>)}
          </Table>
        )}
      </Card>

      <Card title="Reviews" aside={<Link className="ca-link" href="/admin/reviews">Moderate</Link>}>
        {reviews.rows.length === 0 ? <Empty title="No reviews yet" /> : (
          <ul className="ca-list">{reviews.rows.map((r) => <li className="ca-list-item" key={r.id}><span>{authors.get(r.customer_id)?.full_name || "Customer"} · pitch {r.pitch_rating}/5<br /><small className="ca-muted">{r.comment || "No comment"}</small></span><Pill value={r.status} /></li>)}</ul>
        )}
      </Card>
    </div>
  );
}

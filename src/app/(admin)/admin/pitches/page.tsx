import Link from "next/link";
import { all, byIds, list } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, FilterBar, Notice, PageHeader, Pagination, Pill, Table } from "@/modules/admin/components/ui";
import { PhotoThumb } from "@/modules/admin/components/PhotoThumb";
import { fmtMoney } from "@/modules/admin/lib/format";
import { isUuid, oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Pitches" };
const STATUSES = ["draft", "pending_approval", "published", "maintenance", "inactive"] as const;
const CATEGORIES = ["5v5", "7v7", "9v9", "11v11"] as const;

export default async function PitchesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const photosMode = param(sp, "photos") === "pending";
  const facilityId = param(sp, "facility");

  const res = await list("pitches", {
    select: "id,name,slug,category,status,base_price_mad,facility_id,surface_type,created_at",
    filters: [
      { col: "status", op: "eq", value: oneOf(param(sp, "status"), STATUSES) },
      { col: "category", op: "eq", value: oneOf(param(sp, "category"), CATEGORIES) },
      { col: "facility_id", op: "eq", value: isUuid(facilityId) ? facilityId : undefined },
    ],
    search: { cols: ["name", "slug"], q: param(sp, "q") },
    order: { col: "created_at" }, page,
  });
  const [facilities, facilityOptions, pendingPhotos] = await Promise.all([
    byIds("facilities", res.rows.map((p) => p.facility_id), "id,name"),
    all("facilities", "id,name"),
    photosMode ? list("pitch_photos", { filters: [{ col: "approval_status", op: "eq", value: "pending" }], order: { col: "created_at" }, pageSize: 24 }) : Promise.resolve(null),
  ]);
  const photoPitches = pendingPhotos ? await byIds("pitches", pendingPhotos.rows.map((p) => p.pitch_id), "id,name") : new Map();

  return (
    <div>
      <PageHeader eyebrow="SUPPLY" title="Pitches" subtitle="Publish or unpublish pitches and manage their format. The public website currently shows 5v5 only; other formats stay in the database for later." />
      <Notice>Customers only see <b>published 5v5</b> pitches of <b>approved</b> facilities. 7v7, 9v9 and 11v11 are supported here but intentionally hidden publicly.</Notice>
      <FilterBar action="/admin/pitches" sp={sp} fields={[
        { name: "q", label: "Search", placeholder: "Pitch name…" },
        { name: "status", label: "Status", type: "select", options: STATUSES.map((s) => [s, s.replaceAll("_", " ")]) },
        { name: "category", label: "Format", type: "select", options: CATEGORIES.map((c) => [c, c]) },
        { name: "facility", label: "Facility", type: "select", options: facilityOptions.rows.map((f) => [f.id, f.name]) },
        { name: "photos", label: "Photos", type: "select", options: [["pending", "Needing review"]] },
      ]} />

      {photosMode && (
        <Card title="Photos awaiting review">
          {pendingPhotos?.error ? <ErrorBox message={pendingPhotos.error} /> : !pendingPhotos?.rows.length ? <Empty title="No photos are waiting for review" /> : (
            <div className="ca-photo-grid">
              {pendingPhotos.rows.map((ph) => (
                <figure key={ph.id} className="ca-photo-card">
                  <PhotoThumb path={ph.storage_path} alt={ph.alt_text} />
                  <figcaption>
                    <Link className="ca-link" href={`/admin/pitches/${ph.pitch_id}`}>{photoPitches.get(ph.pitch_id)?.name ?? "Pitch"}</Link>
                    <div className="ca-action-row">
                      <ActionForm fn="admin_review_pitch_photo" fields={{ p_photo_id: ph.id, p_decision: "approved" }} submit="Approve" tone="primary" inline />
                      <ActionForm fn="admin_review_pitch_photo" fields={{ p_photo_id: ph.id, p_decision: "rejected" }} submit="Reject" tone="danger" inline />
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </Card>
      )}

      <Card>
        {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No pitches match" hint="Change the filters or clear them." /> : (
          <>
            <Table head={["Pitch", "Facility", "Format", "Price / hour", "Status", "Actions"]}>
              {res.rows.map((p) => (
                <tr key={p.id}>
                  <td><Link className="ca-link" href={`/admin/pitches/${p.id}`}>{p.name}</Link></td>
                  <td><Link className="ca-link" href={`/admin/facilities/${p.facility_id}`}>{facilities.get(p.facility_id)?.name ?? "—"}</Link></td>
                  <td>{p.category}</td><td>{fmtMoney(p.base_price_mad)}</td><td><Pill value={p.status} /></td>
                  <td>{p.status === "published"
                    ? <ActionForm fn="admin_set_pitch_status" fields={{ p_pitch_id: p.id, p_status: "inactive" }} submit="Unpublish" confirm="Unpublish this pitch?" inline />
                    : <ActionForm fn="admin_set_pitch_status" fields={{ p_pitch_id: p.id, p_status: "published" }} submit="Publish" tone="primary" inline />}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base="/admin/pitches" />
          </>
        )}
      </Card>
    </div>
  );
}

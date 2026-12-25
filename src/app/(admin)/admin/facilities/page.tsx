import Link from "next/link";
import { all, byIds, list, type Row } from "@/modules/admin/lib/db";
import { FilterBar, Card, Empty, ErrorBox, PageHeader, Pagination, Pill, Table } from "@/modules/admin/components/ui";
import { fmtDate } from "@/modules/admin/lib/format";
import { oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Facilities" };
const STATUSES = ["draft", "under_review", "approved", "rejected", "suspended", "closed"] as const;

export default async function FacilitiesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const status = oneOf(param(sp, "status"), STATUSES);
  const res = await list("facilities", {
    select: "id,name,slug,neighborhood,city,status,partner_account_id,contact_phone,created_at",
    filters: [{ col: "status", op: "eq", value: status }, { col: "city", op: "eq", value: param(sp, "city") }],
    search: { cols: ["name", "neighborhood", "address", "city"], q: param(sp, "q") },
    order: { col: "created_at" }, page,
  });
  const ids = res.rows.map((f) => f.id);
  const [partners, pitchRows] = await Promise.all([
    byIds("partner_accounts", res.rows.map((f) => f.partner_account_id), "id,display_name"),
    ids.length ? all("pitches", "facility_id,status,category", [{ col: "facility_id", op: "in", value: ids }]).then((r) => r.rows) : Promise.resolve([] as Row[]),
  ]);
  const pitchCount = (id: string) => pitchRows.filter((p) => p.facility_id === id).length;
  const cities = ["Casablanca"];

  return (
    <div>
      <PageHeader eyebrow="SUPPLY" title="Facilities" subtitle="Every registered facility. Only approved facilities appear on the public website." />
      <FilterBar action="/admin/facilities" sp={sp} fields={[
        { name: "q", label: "Search", placeholder: "Name, neighbourhood, address…" },
        { name: "status", label: "Status", type: "select", options: STATUSES.map((s) => [s, s.replaceAll("_", " ")]) },
        { name: "city", label: "City", type: "select", options: cities.map((c) => [c, c]) },
      ]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No facilities match" hint="Change the filters or clear them." /> : (
          <>
            <Table head={["Facility", "Neighbourhood", "Partner", "Pitches", "Status", "Registered", ""]}>
              {res.rows.map((f) => (
                <tr key={f.id}>
                  <td><Link className="ca-link" href={`/admin/facilities/${f.id}`}>{f.name}</Link></td>
                  <td>{f.neighborhood ?? "—"}, {f.city}</td>
                  <td>{partners.get(f.partner_account_id)?.display_name ?? "—"}</td>
                  <td>{pitchCount(f.id)}</td>
                  <td><Pill value={f.status} /></td>
                  <td>{fmtDate(f.created_at)}</td>
                  <td><Link className="ca-link" href={`/admin/facilities/${f.id}`}>Manage →</Link></td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base="/admin/facilities" />
          </>
        )}
      </Card>
    </div>
  );
}

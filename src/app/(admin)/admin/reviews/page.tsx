import Link from "next/link";
import { byIds, list } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, FilterBar, Notice, PageHeader, Pagination, Pill, Table } from "@/modules/admin/components/ui";
import { fmtDateTime } from "@/modules/admin/lib/format";
import { oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const rating = Number(param(sp, "rating"));
  const res = await list("reviews", {
    filters: [{ col: "status", op: "eq", value: oneOf(param(sp, "status"), ["published", "hidden"] as const) }, ...(rating >= 1 && rating <= 5 ? [{ col: "pitch_rating", op: "lte" as const, value: rating }] : [])],
    search: { cols: ["comment"], q: param(sp, "q") }, order: { col: "created_at" }, page,
  });
  const [pitches, customers] = await Promise.all([
    byIds("pitches", res.rows.map((r) => r.pitch_id), "id,name,facility_id"),
    byIds("profiles", res.rows.map((r) => r.customer_id), "id,full_name,email"),
  ]);
  const facilities = await byIds("facilities", [...pitches.values()].map((p) => p.facility_id), "id,name");

  return (
    <div>
      <PageHeader eyebrow="PEOPLE" title="Reviews" subtitle="Pitch and facility ratings are shown separately. Hiding a review removes it from the public site and from ratings." />
      <Notice>Customers can review a pitch only after a completed booking; the database enforces this. Hide only inappropriate content and record the reason.</Notice>
      <FilterBar action="/admin/reviews" sp={sp} fields={[
        { name: "q", label: "Search comments", placeholder: "Keyword…" },
        { name: "status", label: "Visibility", type: "select", options: [["published", "Published"], ["hidden", "Hidden"]] },
        { name: "rating", label: "Pitch rating up to", type: "select", options: [["1", "1★"], ["2", "2★"], ["3", "3★"], ["4", "4★"], ["5", "5★"]] },
      ]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No reviews match" hint="Reviews appear after customers complete a game." /> : (
          <>
            <Table head={["Customer", "Pitch / facility", "Pitch ★", "Facility ★", "Comment", "Date", "Status", "Moderation"]}>
              {res.rows.map((r) => {
                const p = pitches.get(r.pitch_id);
                return (
                  <tr key={r.id}>
                    <td><Link className="ca-link" href={`/admin/customers/${r.customer_id}`}>{customers.get(r.customer_id)?.full_name || "Customer"}</Link></td>
                    <td><Link className="ca-link" href={`/admin/pitches/${r.pitch_id}`}>{p?.name ?? "—"}</Link><br /><small className="ca-muted">{facilities.get(p?.facility_id)?.name}</small></td>
                    <td>{r.pitch_rating}</td><td>{r.facility_rating}</td>
                    <td className="ca-wrap">{r.comment || <span className="ca-muted">No comment</span>}{r.partner_response && <div className="ca-muted">Partner: {r.partner_response}</div>}</td>
                    <td>{fmtDateTime(r.created_at)}</td><td><Pill value={r.status} /></td>
                    <td>{r.status === "published" ? (
                      <ActionForm fn="admin_set_review_status" fields={{ p_review_id: r.id, p_status: "hidden" }} submit="Hide" tone="danger" inline confirm="Hide this review from the public?"><input name="p_note" placeholder="Reason (required)" required /></ActionForm>
                    ) : <ActionForm fn="admin_set_review_status" fields={{ p_review_id: r.id, p_status: "published" }} submit="Restore" tone="primary" inline />}</td>
                  </tr>
                );
              })}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base="/admin/reviews" />
          </>
        )}
      </Card>
    </div>
  );
}

import Link from "next/link";
import { byIds, list } from "@/modules/admin/lib/db";
import { Card, Empty, ErrorBox, FilterBar, PageHeader, Pagination, Pill, Table, Tabs } from "@/modules/admin/components/ui";
import { fmtDateTime, label, relativeTime } from "@/modules/admin/lib/format";
import { oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Support" };
const STATUSES = ["open", "in_progress", "resolved", "closed"] as const;
const PRIORITIES = ["urgent", "high", "normal", "low"] as const;

export default async function SupportPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const who = oneOf(param(sp, "who"), ["partner", "customer"] as const);
  const res = await list("support_tickets", {
    filters: [
      { col: "status", op: "eq", value: oneOf(param(sp, "status"), STATUSES) },
      { col: "priority", op: "eq", value: oneOf(param(sp, "priority"), PRIORITIES) },
      ...(who === "partner" ? [{ col: "partner_account_id", op: "notnull" as const }] : []),
    ],
    search: { cols: ["subject", "category"], q: param(sp, "q") },
    order: { col: "partner_account_id", asc: false, nullsFirst: false }, thenOrder: { col: "created_at", asc: false }, page,
  });
  const rows = who === "customer" ? res.rows.filter((t) => !t.partner_account_id) : res.rows;
  const [people, partners, admins] = await Promise.all([
    byIds("profiles", rows.map((t) => t.requester_id), "id,full_name,email"),
    byIds("partner_accounts", rows.map((t) => t.partner_account_id), "id,display_name"),
    byIds("profiles", rows.map((t) => t.assigned_admin), "id,full_name"),
  ]);
  const view = who ?? "all";

  return (
    <div>
      <PageHeader eyebrow="PEOPLE" title="Support" subtitle="Partner tickets are listed first: partners receive priority support." />
      <Tabs current={view} items={[{ key: "all", label: "All tickets", href: "/admin/support" }, { key: "partner", label: "Partner", href: "/admin/support?who=partner" }, { key: "customer", label: "Customer", href: "/admin/support?who=customer" }]} />
      <FilterBar action="/admin/support" sp={sp} fields={[
        { name: "q", label: "Search", placeholder: "Subject or category…" },
        { name: "status", label: "Status", type: "select", options: STATUSES.map((s) => [s, label(s)]) },
        { name: "priority", label: "Priority", type: "select", options: PRIORITIES.map((s) => [s, label(s)]) },
      ]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : rows.length === 0 ? <Empty title="No tickets match" hint="Customer and partner requests, including escalated AI conversations, appear here." /> : (
          <>
            <Table head={["Ticket", "From", "Category", "Priority", "Status", "Assigned", "Updated"]}>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td><Link className="ca-link" href={`/admin/support/${t.id}`}>{t.subject}</Link></td>
                  <td>{t.partner_account_id ? <><Pill value="active">Partner</Pill> {partners.get(t.partner_account_id)?.display_name}</> : (people.get(t.requester_id)?.full_name || people.get(t.requester_id)?.email || "Customer")}</td>
                  <td>{label(t.category)}</td><td><Pill value={t.priority} /></td><td><Pill value={t.status} /></td>
                  <td>{admins.get(t.assigned_admin)?.full_name ?? "—"}</td><td title={fmtDateTime(t.updated_at)}>{relativeTime(t.updated_at)}</td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base="/admin/support" />
          </>
        )}
      </Card>
    </div>
  );
}

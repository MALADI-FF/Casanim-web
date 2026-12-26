import { all, byIds, list } from "@/modules/admin/lib/db";
import { Card, Empty, ErrorBox, FilterBar, PageHeader, Pagination, Table, Tabs } from "@/modules/admin/components/ui";
import { fmtDateTime, label } from "@/modules/admin/lib/format";
import { isUuid, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const page = pageParam(sp);
  const tab = param(sp, "tab") === "admins" ? "admins" : "log";
  const actor = param(sp, "actor");

  if (tab === "admins") {
    const rows = await all("audit_logs", "actor_id,action,created_at", [], 5000);
    const stats = new Map<string, { n: number; last: string; actions: Map<string, number> }>();
    for (const r of rows.rows) {
      const k = String(r.actor_id ?? "system");
      const s = stats.get(k) ?? { n: 0, last: "", actions: new Map() };
      s.n++; if (String(r.created_at) > s.last) s.last = String(r.created_at);
      s.actions.set(r.action, (s.actions.get(r.action) ?? 0) + 1); stats.set(k, s);
    }
    const names = await byIds("profiles", [...stats.keys()], "id,full_name,email");
    return (
      <div>
        <PageHeader eyebrow="BUSINESS" title="Audit log" subtitle="Administrator activity history." />
        <Tabs current="admins" items={[{ key: "log", label: "All events", href: "/admin/audit-logs" }, { key: "admins", label: "By administrator", href: "/admin/audit-logs?tab=admins" }]} />
        <Card>
          {rows.error ? <ErrorBox message={rows.error} /> : stats.size === 0 ? <Empty title="No administrator activity yet" /> : (
            <Table head={["Administrator", "Actions", "Last activity", "Most frequent"]}>
              {[...stats.entries()].sort((a, b) => b[1].n - a[1].n).map(([id, s]) => (
                <tr key={id}><td>{id === "system" ? "System" : names.get(id)?.full_name || names.get(id)?.email || id}</td><td>{s.n}</td><td>{fmtDateTime(s.last)}</td><td>{[...s.actions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => `${a} (${n})`).join(", ")}</td></tr>
              ))}
            </Table>
          )}
          {rows.truncated && <p className="ca-stat-foot">Based on the most recent 5,000 events.</p>}
        </Card>
      </div>
    );
  }

  const res = await list("audit_logs", {
    filters: [{ col: "entity_type", op: "eq", value: param(sp, "entity") }, { col: "actor_id", op: "eq", value: isUuid(actor) ? actor : undefined }],
    search: { cols: ["action", "entity_id"], q: param(sp, "q") }, order: { col: "created_at" }, page, pageSize: 30,
  });
  const [actors, entities] = await Promise.all([
    byIds("profiles", res.rows.map((r) => r.actor_id), "id,full_name,email"),
    all("audit_logs", "entity_type", [], 2000),
  ]);
  return (
    <div>
      <PageHeader eyebrow="BUSINESS" title="Audit log" subtitle="Append-only record of sensitive administrative changes, with before and after values." />
      <Tabs current="log" items={[{ key: "log", label: "All events", href: "/admin/audit-logs" }, { key: "admins", label: "By administrator", href: "/admin/audit-logs?tab=admins" }]} />
      <FilterBar action="/admin/audit-logs" sp={sp} fields={[{ name: "q", label: "Search", placeholder: "Action or record id…" }, { name: "entity", label: "Record type", type: "select", options: [...new Set(entities.rows.map((e) => e.entity_type))].map((e) => [e, label(e)]) }]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No audit events" hint="Every administrative change made from this dashboard is recorded here." /> : (
          <>
            <Table head={["When", "Administrator", "Action", "Record", "Details"]}>
              {res.rows.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDateTime(r.created_at)}</td><td>{actors.get(r.actor_id)?.full_name || actors.get(r.actor_id)?.email || (r.actor_id ? "User" : "System")}</td>
                  <td><b>{r.action}</b></td><td>{label(r.entity_type)}<br /><small className="ca-muted">{r.entity_id}</small></td>
                  <td><details className="ca-details"><summary>Before / after</summary><pre>{JSON.stringify({ before: r.before_data, after: r.after_data }, null, 2)}</pre></details></td>
                </tr>
              ))}
            </Table>
            <Pagination page={page} total={res.count} pageSize={30} sp={sp} base="/admin/audit-logs" />
          </>
        )}
      </Card>
    </div>
  );
}

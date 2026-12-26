import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/session";
import { all, byIds, list } from "@/modules/admin/lib/db";
import { getAttention } from "@/modules/admin/data/overview";
import { Card, Empty, ErrorBox, FilterBar, PageHeader, Pagination, Pill, Table, Tabs } from "@/modules/admin/components/ui";
import { fmtDateTime, label, relativeTime } from "@/modules/admin/lib/format";
import { pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const me = await requireSuperAdmin("/admin/notifications");
  const tab = param(sp, "tab") === "log" ? "log" : "centre";
  const page = pageParam(sp);

  if (tab === "log") {
    const res = await list("notifications", { filters: [{ col: "notification_type", op: "eq", value: param(sp, "type") }], search: { cols: ["title", "body"], q: param(sp, "q") }, order: { col: "created_at" }, page });
    const users = await byIds("profiles", res.rows.map((n) => n.user_id), "id,full_name,email");
    const types = (await all("notifications", "notification_type", [], 1000)).rows.map((r) => r.notification_type);
    return (
      <div>
        <PageHeader eyebrow="OPERATIONS" title="Notifications" subtitle="Delivery records of in-app notifications sent by the platform." />
        <Tabs current="log" items={[{ key: "centre", label: "Action centre", href: "/admin/notifications" }, { key: "log", label: "Delivery log", href: "/admin/notifications?tab=log" }]} />
        <FilterBar action="/admin/notifications" sp={{ ...sp, tab: "log" }} fields={[{ name: "q", label: "Search", placeholder: "Title or text…" }, { name: "type", label: "Type", type: "select", options: [...new Set(types)].map((t) => [t, label(t)]) }]} />
        <Card>
          {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No notifications sent yet" /> : (
            <>
              <Table head={["Recipient", "Type", "Title", "Read", "Sent"]}>
                {res.rows.map((n) => <tr key={n.id}><td>{users.get(n.user_id)?.full_name || users.get(n.user_id)?.email || "—"}</td><td>{label(n.notification_type)}</td><td><b>{n.title}</b><br /><small className="ca-muted">{n.body?.slice(0, 90)}</small></td><td>{n.read_at ? <Pill value="active">Read</Pill> : <Pill value="pending">Unread</Pill>}</td><td>{fmtDateTime(n.created_at)}</td></tr>)}
              </Table>
              <Pagination page={page} total={res.count} pageSize={25} sp={{ ...sp, tab: "log" }} base="/admin/notifications" />
            </>
          )}
        </Card>
      </div>
    );
  }

  const [attention, mine, apps, disputes, tickets, facilities] = await Promise.all([
    getAttention(),
    list("notifications", { filters: [{ col: "user_id", op: "eq", value: me.id }], order: { col: "created_at" }, pageSize: 10 }),
    list("partner_applications", { filters: [{ col: "status", op: "in", value: ["submitted", "contacted", "inspection_pending"] }], order: { col: "created_at" }, pageSize: 5 }),
    list("disputes", { filters: [{ col: "status", op: "in", value: ["open", "under_review"] }], order: { col: "created_at" }, pageSize: 5 }),
    list("support_tickets", { filters: [{ col: "status", op: "eq", value: "open" }], order: { col: "created_at" }, pageSize: 5 }),
    list("facilities", { filters: [{ col: "status", op: "eq", value: "under_review" }], order: { col: "created_at" }, pageSize: 5 }),
  ]);
  const feed = [
    ...apps.rows.map((a) => ({ at: a.created_at, kind: "New partner application", text: `${a.business_name} (${a.city})`, href: "/admin/partners?tab=applications" })),
    ...facilities.rows.map((f) => ({ at: f.created_at, kind: "Facility approval request", text: f.name, href: `/admin/facilities/${f.id}` })),
    ...disputes.rows.map((d) => ({ at: d.created_at, kind: "Booking dispute", text: `${label(d.category)}: ${d.description?.slice(0, 70)}`, href: "/admin/disputes" })),
    ...tickets.rows.map((t) => ({ at: t.created_at, kind: t.priority === "high" || t.priority === "urgent" ? "Urgent complaint / ticket" : "Support ticket", text: t.subject, href: `/admin/support/${t.id}` })),
  ].sort((x, y) => String(y.at).localeCompare(String(x.at)));
  const waiting = attention.filter((a) => (a.count ?? 0) > 0);

  return (
    <div>
      <PageHeader eyebrow="OPERATIONS" title="Notifications" subtitle="Everything that needs an administrator, built from live records. Resolve an item and it disappears here." />
      <Tabs current="centre" items={[{ key: "centre", label: "Action centre", href: "/admin/notifications" }, { key: "log", label: "Delivery log", href: "/admin/notifications?tab=log" }]} />
      <div className="ca-two-col">
        <Card title="Pending administrative actions">
          {waiting.length === 0 ? <Empty title="You are all caught up" hint="New applications, approvals, disputes and complaints will show up here." /> : (
            <ul className="ca-list">{waiting.map((a) => <li className="ca-list-item" key={a.key}><span><b className={a.severity === "high" ? "ca-tone-warn" : undefined}>{a.count}</b> {a.label.toLowerCase()}</span><Link className="ca-link" href={a.href}>Open</Link></li>)}</ul>
          )}
        </Card>
        <Card title="Your notifications">
          {mine.rows.length === 0 ? <Empty title="No personal notifications" hint="System events addressed to your account appear here." /> : (
            <ul className="ca-list">{mine.rows.map((n) => <li className="ca-list-item" key={n.id}><span><b>{n.title}</b><br /><small className="ca-muted">{n.body}</small></span><span className="ca-muted">{relativeTime(n.created_at)}</span></li>)}</ul>
          )}
        </Card>
      </div>
      <Card title="Latest events needing attention">
        {feed.length === 0 ? <Empty title="No recent events" /> : (
          <ul className="ca-list">{feed.map((f, i) => <li className="ca-list-item" key={i}><span><b>{f.kind}</b><br /><small className="ca-muted">{f.text}</small></span><span><Link className="ca-link" href={f.href}>Open</Link> <span className="ca-muted">· {relativeTime(f.at)}</span></span></li>)}</ul>
        )}
      </Card>
    </div>
  );
}

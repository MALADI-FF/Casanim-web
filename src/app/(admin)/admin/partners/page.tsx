import Link from "next/link";
import { all, list } from "@/modules/admin/lib/db";
import { ActionForm } from "@/modules/admin/components/ActionForm";
import { Card, Empty, ErrorBox, FilterBar, Notice, PageHeader, Pagination, Pill, Table, Tabs } from "@/modules/admin/components/ui";
import { fmtDate } from "@/modules/admin/lib/format";
import { oneOf, pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

export const metadata = { title: "Partners" };
const ACCOUNT_STATUS = ["pending", "active", "suspended", "rejected"] as const;
const APP_STATUS = ["submitted", "contacted", "inspection_pending", "approved", "rejected"] as const;

export default async function PartnersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams;
  const tab = param(sp, "tab") === "applications" ? "applications" : "accounts";
  const page = pageParam(sp);
  const [accounts, apps, pendingApps] = await Promise.all([
    tab === "accounts" ? list("partner_accounts", {
      filters: [{ col: "status", op: "eq", value: oneOf(param(sp, "status"), ACCOUNT_STATUS) }],
      search: { cols: ["display_name", "legal_name", "contact_email"], q: param(sp, "q") }, order: { col: "created_at" }, page,
    }) : null,
    tab === "applications" ? list("partner_applications", {
      filters: [{ col: "status", op: "eq", value: oneOf(param(sp, "status"), APP_STATUS) }],
      search: { cols: ["business_name", "applicant_name", "email", "city"], q: param(sp, "q") }, order: { col: "created_at" }, page,
    }) : null,
    all("partner_applications", "id,status", [{ col: "status", op: "in", value: ["submitted", "contacted", "inspection_pending"] }]),
  ]);
  const facilities = accounts?.rows.length ? await all("facilities", "id,partner_account_id", [{ col: "partner_account_id", op: "in", value: accounts.rows.map((a) => a.id) }]) : { rows: [] };

  return (
    <div>
      <PageHeader eyebrow="SUPPLY" title="Partners" subtitle="Partner accounts are controlled by CASANIM. There is no public partner registration; applications are vetted here." />
      <Tabs current={tab} items={[
        { key: "accounts", label: "Partner accounts", href: "/admin/partners" },
        { key: "applications", label: "Applications", href: "/admin/partners?tab=applications", count: pendingApps.rows.length },
      ]} />
      <FilterBar action="/admin/partners" sp={sp} fields={[
        { name: "q", label: "Search", placeholder: tab === "accounts" ? "Name or email…" : "Business, applicant, city…" },
        { name: "status", label: "Status", type: "select", options: (tab === "accounts" ? ACCOUNT_STATUS : APP_STATUS).map((s) => [s, s.replaceAll("_", " ")]) },
        ...(tab === "applications" ? [{ name: "tab", label: "Tab", type: "select" as const, options: [["applications", "Applications"] as [string, string]] }] : []),
      ]} />

      {tab === "accounts" ? (
        <Card>
          {accounts?.error ? <ErrorBox message={accounts.error} /> : !accounts?.rows.length ? <Empty title="No partner accounts match" /> : (
            <>
              <Table head={["Partner", "Contact", "Facilities", "Status", "Since", "Actions"]}>
                {accounts.rows.map((a) => (
                  <tr key={a.id}>
                    <td><Link className="ca-link" href={`/admin/partners/${a.id}`}>{a.display_name}</Link><br /><small className="ca-muted">{a.legal_name}</small></td>
                    <td>{a.contact_email ?? "—"}<br /><small className="ca-muted">{a.contact_phone}</small></td>
                    <td>{facilities.rows.filter((f) => f.partner_account_id === a.id).length}</td>
                    <td><Pill value={a.status} /></td><td>{fmtDate(a.created_at)}</td>
                    <td>{a.status === "active"
                      ? <ActionForm fn="admin_set_partner_status" fields={{ p_partner_id: a.id, p_status: "suspended" }} submit="Suspend" tone="danger" confirm="Suspend this partner account?" inline />
                      : <ActionForm fn="admin_set_partner_status" fields={{ p_partner_id: a.id, p_status: "active" }} submit={a.status === "suspended" ? "Reactivate" : "Activate"} tone="primary" inline />}</td>
                  </tr>
                ))}
              </Table>
              <Pagination page={page} total={accounts.count} pageSize={25} sp={sp} base="/admin/partners" />
            </>
          )}
        </Card>
      ) : (
        <>
          <Notice>Approving an application records the decision only. Creating the partner account, user and facility access remains a controlled CASANIM provisioning step (not automated yet).</Notice>
          <Card>
            {apps?.error ? <ErrorBox message={apps.error} /> : !apps?.rows.length ? <Empty title="No applications" hint="Applications submitted through the public partner form appear here." /> : (
              <>
                <Table head={["Business", "Applicant", "City", "Status", "Received", "Decision"]}>
                  {apps.rows.map((a) => (
                    <tr key={a.id}>
                      <td><b>{a.business_name}</b><br /><small className="ca-muted">{a.message?.slice(0, 80)}</small></td>
                      <td>{a.applicant_name}<br /><small className="ca-muted">{a.email} · {a.phone}</small></td>
                      <td>{a.city}</td><td><Pill value={a.status} /></td><td>{fmtDate(a.created_at)}</td>
                      <td>
                        {a.status === "approved" || a.status === "rejected" ? <small className="ca-muted">{a.decision_notes}</small> : (
                          <ActionForm fn="admin_review_partner_application" fields={{ p_id: a.id }} submit="Save decision" inline>
                            <select name="p_status" defaultValue={a.status}>{APP_STATUS.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}</select>
                            <input name="p_notes" placeholder="Decision note (required to approve or reject)" />
                          </ActionForm>
                        )}
                      </td>
                    </tr>
                  ))}
                </Table>
                <Pagination page={page} total={apps.count} pageSize={25} sp={sp} base="/admin/partners" />
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

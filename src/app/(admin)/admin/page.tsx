import Link from "next/link";
import { Banknote, Building2, CalendarCheck, CalendarClock, ClipboardList, Handshake, Trophy, Users } from "lucide-react";
import { getAttention, getOverview } from "@/modules/admin/data/overview";
import { BarChart, Card, Empty, ErrorBox, Meter, Notice, PageHeader, Pill, Stat, Table } from "@/modules/admin/components/ui";
import { fmtDateTime, fmtMoney, fmtNumber, relativeTime } from "@/modules/admin/lib/format";

export const metadata = { title: "Overview" };

const n = (v: number | null | undefined) => fmtNumber(v);

export default async function AdminOverviewPage() {
  const [o, attention] = await Promise.all([getOverview(), getAttention()]);
  const c = o.counts;
  const pending = attention.filter((a) => (a.count ?? 0) > 0);
  const statusParts = Object.entries(o.byStatus).map(([label, value]) => ({ label: label.replaceAll("_", " "), value, tone: label === "completed" || label === "confirmed" ? "green" : label === "cancelled" || label === "rejected" || label === "no_show" ? "red" : "amber" }));

  return (
    <div>
      <PageHeader eyebrow="OVERVIEW" title="Platform overview" subtitle="Live figures from the CASANIM database. Empty values mean there are no records yet, not that data is hidden." actions={<span className="ca-date-chip">Casablanca · MAD</span>} />
      {o.errors.length > 0 && <ErrorBox message={`Some figures could not be read: ${[...new Set(o.errors)].join("; ")}`} />}

      <div className="ca-grid ca-grid-4">
        <Stat label="Customers" value={n(c.customers)} foot="Registered customer accounts" icon={Users} href="/admin/customers" />
        <Stat label="Partner facilities" value={n(c.facilities)} foot={`${n(c.partners)} partner accounts (${n(c.activePartners)} active)`} icon={Building2} href="/admin/facilities" />
        <Stat label="Pitches" value={n(c.pitches)} foot="Across all facilities" icon={Trophy} href="/admin/pitches" />
        <Stat label="Bookings" value={n(c.bookings)} foot="All booking records" icon={CalendarCheck} href="/admin/bookings" />
        <Stat label="Today's bookings" value={n(c.todays)} foot="Games starting today (Casablanca)" icon={CalendarClock} href="/admin/bookings" />
        <Stat label="Pending requests" value={n(c.pendingReq)} foot="Awaiting partner confirmation" icon={ClipboardList} href="/admin/bookings?status=pending_confirmation" tone={(c.pendingReq ?? 0) > 0 ? "warn" : undefined} />
        <Stat label="Pending partner applications" value={n(c.pendingApps)} foot="Submitted, contacted or in inspection" icon={Handshake} href="/admin/partners?tab=applications" tone={(c.pendingApps ?? 0) > 0 ? "warn" : undefined} />
        <Stat label="Recorded paid payments" value={fmtMoney(o.revenue.paid)} foot={o.revenue.paid === 0 ? "No verified payments recorded yet" : "Sum of payments with status paid"} icon={Banknote} href="/admin/finance" />
      </div>

      <div className="ca-two-col">
        <Card title="Bookings created, last 14 days" aside={<span className="ca-muted">{o.byDay.reduce((s, d) => s + d.value, 0)} total</span>}>
          {o.byDay.some((d) => d.value > 0) ? <BarChart data={o.byDay} /> : <Empty title="No bookings in the last 14 days" hint="The chart fills in as bookings are created." />}
          {statusParts.length > 0 && <Meter parts={statusParts} />}
        </Card>
        <Card title="Needs your attention" aside={<Link className="ca-link" href="/admin/notifications">Open centre</Link>}>
          {pending.length === 0 ? <Empty title="Nothing is waiting for you" hint="New applications, disputes and requests appear here." /> : (
            <ul className="ca-list">
              {pending.map((a) => (
                <li className="ca-list-item" key={a.key}>
                  <span><b className={a.severity === "high" ? "ca-tone-warn" : undefined}>{a.count}</b> {a.label.toLowerCase()}</span>
                  <Link className="ca-link" href={a.href}>Open</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="ca-grid ca-grid-3">
        <Stat label="Recorded booking value" value={fmtMoney(o.revenue.bookingValue)} foot="Total customer price of live bookings (excludes cancelled, rejected, expired)" />
        <Stat label="CASANIM commission recorded" value={fmtMoney(o.revenue.commission)} foot={o.revenue.commission === 0 ? "No commission ledger entries yet" : "Sum of platform_commission ledger entries"} />
        <Stat label="Payment provider" value="Not connected" foot="Online card payments cannot be verified until a provider is integrated" tone="warn" />
      </div>
      {o.revenue.truncated && <Notice tone="warn">Financial totals were capped at 5,000 rows per query and may be incomplete.</Notice>}

      <div className="ca-two-col">
        <Card title="Recent bookings" aside={<Link className="ca-link" href="/admin/bookings">All bookings</Link>}>
          {o.recentBookings.length === 0 ? <Empty title="No bookings yet" /> : (
            <Table head={["Reference", "Customer", "Pitch", "Starts", "Status", "Total"]}>
              {o.recentBookings.map((b) => (
                <tr key={b.id}>
                  <td><Link className="ca-link" href={`/admin/bookings/${b.id}`}>{b.booking_code}</Link></td>
                  <td>{b.customer_name}</td><td>{b.pitch_name}</td><td>{fmtDateTime(b.starts_at)}</td>
                  <td><Pill value={b.status} /></td><td>{fmtMoney(b.total_customer_mad)}</td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Recent customer registrations" aside={<Link className="ca-link" href="/admin/customers">All customers</Link>}>
          {o.recentCustomers.length === 0 ? <Empty title="No customers yet" /> : (
            <ul className="ca-list">
              {o.recentCustomers.map((p) => (
                <li className="ca-list-item" key={p.id}>
                  <span><Link className="ca-link" href={`/admin/customers/${p.id}`}>{p.full_name || p.email || "Unnamed"}</Link><br /><small className="ca-muted">{p.email}</small></span>
                  <span className="ca-muted">{relativeTime(p.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Recent partner and admin activity">
        {o.partnerActivity.length === 0 ? <Empty title="No activity recorded yet" /> : (
          <ul className="ca-list">
            {o.partnerActivity.map((a, i) => (
              <li className="ca-list-item" key={i}>
                <span><Link className="ca-link" href={a.href}>{a.title}</Link><br /><small className="ca-muted">{a.detail}</small></span>
                <span className="ca-muted">{relativeTime(a.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Platform safeguards">
        <ul className="ca-list">
          <li className="ca-list-item"><span>Row-level security on all tables</span><Pill value="active">Enabled</Pill></li>
          <li className="ca-list-item"><span>Online payment provider and webhooks</span><Pill value="pending">Not connected</Pill></li>
          <li className="ca-list-item"><span>Scheduled booking lifecycle (expiry, reminders, no-show)</span><Pill value="pending">Needs a scheduler</Pill></li>
        </ul>
      </Card>
    </div>
  );
}

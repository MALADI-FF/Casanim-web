import { notFound } from "next/navigation";
import Link from "next/link";
import { byIds, list } from "@/modules/admin/lib/db";
import { Card, Empty, ErrorBox, FilterBar, Notice, PageHeader, Pagination, Pill, Table } from "@/modules/admin/components/ui";
import { fmtDate, fmtDateTime, fmtMoney, label } from "@/modules/admin/lib/format";
import { pageParam, param, type SearchParams } from "@/modules/admin/lib/params";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface Section { title: string; blurb: string; table: string; order: string; head: string[]; pitchKey: string; cells: (r: Record<string, any>) => React.ReactNode[] } // eslint-disable-line @typescript-eslint/no-explicit-any

const SECTIONS: Record<string, Section> = {
  pricing: {
    title: "Pricing rules", blurb: "Duration pricing and effective dates for every pitch. Partners edit prices in their dashboard; this view is for oversight.",
    table: "pitch_pricing", order: "valid_from", pitchKey: "pitch_id", head: ["Pitch", "Duration", "Price", "Valid from", "Valid until"],
    cells: (r) => [r.duration_minutes + " min", fmtMoney(r.price_mad), fmtDate(r.valid_from), r.valid_until ? fmtDate(r.valid_until) : "Open-ended"],
  },
  availability: {
    title: "Availability rules", blurb: "Recurring weekly opening hours and slot intervals across all pitches.",
    table: "pitch_availability_rules", order: "weekday", pitchKey: "pitch_id", head: ["Pitch", "Day", "Opens", "Closes", "Slot", "Active"],
    cells: (r) => [DAYS[Number(r.weekday)] ?? r.weekday, String(r.opens_at).slice(0, 5), String(r.closes_at).slice(0, 5), r.slot_interval_minutes + " min", r.is_active ? <Pill key="a" value="active">Active</Pill> : <Pill key="i" value="inactive" />],
  },
  performance: {
    title: "Partner performance", blurb: "Maintenance and closure reports raised by facilities. Open a partner for bookings, no-show rate, ratings and earnings.",
    table: "maintenance_reports", order: "created_at", pitchKey: "pitch_id", head: ["Pitch", "Reason", "Expected reopen", "Status", "Reported"],
    cells: (r) => [r.reason, r.expected_reopen_at ? fmtDateTime(r.expected_reopen_at) : "—", <Pill key="s" value={r.status} />, fmtDateTime(r.created_at)],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return { title: SECTIONS[section]?.title ?? "Admin" };
}

export default async function AdminSectionPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<SearchParams> }) {
  const { section } = await params;
  const cfg = SECTIONS[section];
  if (!cfg) notFound();
  const sp = await searchParams;
  const page = pageParam(sp);
  const pitchFilter = param(sp, "pitch");
  const res = await list(cfg.table, { order: { col: cfg.order, asc: section === "availability" }, page, filters: [{ col: cfg.pitchKey, op: "eq", value: pitchFilter && /^[0-9a-f-]{36}$/i.test(pitchFilter) ? pitchFilter : undefined }] });
  const pitches = await byIds("pitches", res.rows.map((r) => r[cfg.pitchKey]), "id,name");
  const options = (await list("pitches", { select: "id,name", order: { col: "name", asc: true }, pageSize: 100 })).rows.map((p) => [p.id, p.name] as [string, string]);

  return (
    <div>
      <PageHeader eyebrow="SUPPLY" title={cfg.title} subtitle={cfg.blurb} />
      {section === "performance" && <Notice>Disputed incidents should not count against a partner until resolved. Booking-based metrics are on each <Link className="ca-link" href="/admin/partners">partner page</Link>.</Notice>}
      <FilterBar action={`/admin/${section}`} sp={sp} fields={[{ name: "pitch", label: "Pitch", type: "select", options }]} />
      <Card>
        {res.error ? <ErrorBox message={res.error} /> : res.rows.length === 0 ? <Empty title="No records yet" /> : (
          <>
            <Table head={cfg.head}>
              {res.rows.map((r) => (
                <tr key={r.id}>
                  <td><Link className="ca-link" href={`/admin/pitches/${r[cfg.pitchKey]}`}>{pitches.get(r[cfg.pitchKey])?.name ?? label(r[cfg.pitchKey])}</Link></td>
                  {cfg.cells(r).map((c, i) => <td key={i}>{c}</td>)}
                </tr>
              ))}
            </Table>
            <Pagination page={page} total={res.count} pageSize={25} sp={sp} base={`/admin/${section}`} />
          </>
        )}
      </Card>
    </div>
  );
}

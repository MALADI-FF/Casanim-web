import Link from "next/link";
import { all, byIds, list, sum } from "@/modules/admin/lib/db";
import { LIVE_BOOKING } from "@/modules/admin/data/overview";
import { Card, Empty, ErrorBox, KeyValues, Notice, PageHeader, Pill, Stat, Table } from "@/modules/admin/components/ui";
import { fmtDate, fmtDateTime, fmtMoney, label } from "@/modules/admin/lib/format";

export const metadata = { title: "Finance" };

export default async function FinancePage() {
  const [bookings, payments, refunds, settlements, ledger, settings, openDisputes, recentPayments] = await Promise.all([
    all("bookings", "status,payment_method,payment_status,pitch_price_mad,platform_fee_mad,total_customer_mad", [{ col: "status", op: "in", value: LIVE_BOOKING }]),
    all("payments", "status,method,amount_mad"),
    all("refunds", "status,amount_mad"),
    all("partner_settlements", "status,amount_due_mad"),
    all("financial_ledger", "entry_type,amount_mad"),
    all("platform_settings", "key,value", [{ col: "key", op: "in", value: ["monetization_model", "commission_percent", "maintenance_fee_mad"] }]),
    all("disputes", "id", [{ col: "status", op: "in", value: ["open", "under_review"] }]),
    list("payments", { order: { col: "created_at" }, pageSize: 10 }),
  ]);
  const errs = [bookings, payments, refunds, settlements, ledger].map((r) => r.error).filter(Boolean) as string[];
  const setting = (k: string) => settings.rows.find((s) => s.key === k)?.value;
  const model = String(setting("monetization_model") ?? "undecided");
  const pct = Number(setting("commission_percent") ?? 0);

  const bookingValue = sum(bookings.rows, "total_customer_mad");
  const online = bookings.rows.filter((b) => b.payment_method === "online_card");
  const atFacility = bookings.rows.filter((b) => b.payment_method === "pay_at_facility");
  const paid = payments.rows.filter((p) => p.status === "paid");
  const led = (t: string) => sum(ledger.rows.filter((l) => l.entry_type === t), "amount_mad");
  const completedPitch = sum(bookings.rows.filter((b) => b.status === "completed"), "pitch_price_mad");
  const recordedCommission = led("platform_commission");
  const estimated = model === "commission" ? Math.round(completedPitch * pct) / 100 : null;
  const outstanding = sum(settlements.rows.filter((s) => ["pending", "processing"].includes(s.status)), "amount_due_mad");
  const refundBy = (s: string) => sum(refunds.rows.filter((r) => r.status === s), "amount_mad");
  const customers = await byIds("bookings", recentPayments.rows.map((p) => p.booking_id), "id,booking_code");

  return (
    <div>
      <PageHeader eyebrow="BUSINESS" title="Finance" subtitle="Recorded figures come straight from payment, refund, ledger and settlement tables. Estimates are labelled and never presented as received money." />
      {errs.length > 0 && <ErrorBox message={[...new Set(errs)].join("; ")} />}
      <Notice tone="warn">No payment provider is connected yet, so online card payments cannot be verified or refunded automatically. Pay-at-facility money is collected by partners and is not CASANIM cash.</Notice>

      <div className="ca-grid ca-grid-4">
        <Stat label="Total booking value" value={fmtMoney(bookingValue)} foot={`${bookings.rows.length} live bookings (excl. cancelled, rejected, expired)`} />
        <Stat label="Commission — recorded" value={fmtMoney(recordedCommission)} foot="Ledger entries of type platform_commission" />
        <Stat label="Commission — estimated" value={estimated === null ? "Unavailable" : fmtMoney(estimated)} foot={estimated === null ? `Model is “${model}”; no estimate is made` : `${pct}% of completed pitch value. Estimate only`} tone={estimated === null ? undefined : "warn"} />
        <Stat label="Partner earnings — recorded" value={fmtMoney(led("partner_net"))} foot="Ledger entries of type partner_net" />
        <Stat label="Online payments verified" value={fmtMoney(sum(paid.filter((p) => p.method === "online_card"), "amount_mad"))} foot={`${paid.filter((p) => p.method === "online_card").length} paid · ${online.length} online bookings`} />
        <Stat label="Pay-at-facility bookings" value={String(atFacility.length)} foot={`${fmtMoney(sum(atFacility, "total_customer_mad"))} to be collected by partners`} />
        <Stat label="Outstanding partner settlements" value={fmtMoney(outstanding)} foot="Pending and processing settlements" tone={outstanding > 0 ? "warn" : undefined} />
        <Stat label="Refunds" value={fmtMoney(refundBy("processed") + refundBy("completed"))} foot={`${fmtMoney(refundBy("pending"))} pending · ${refunds.rows.length} records`} />
      </div>

      <div className="ca-two-col">
        <Card title="Monetisation configuration">
          <KeyValues items={[["Model", <Pill key="m" value={model === "undecided" ? "pending" : "active"}>{model.replaceAll("_", " ")}</Pill>], ["Commission percent", `${pct}%`], ["Maintenance fee", fmtMoney(setting("maintenance_fee_mad"))]]} />
          <p className="ca-stat-foot">The model is still being decided. Change it under <Link className="ca-link" href="/admin/settings">Settings</Link>.</p>
        </Card>
        <Card title="Payment disputes and exceptions">
          <KeyValues items={[["Open booking disputes", String(openDisputes.rows.length)], ["Failed payments", String(payments.rows.filter((p) => p.status === "failed").length)], ["Ledger debts", fmtMoney(led("debt"))]]} />
          <p className="ca-stat-foot">Disputes are not categorised as payment-specific yet, so all open disputes are counted. <Link className="ca-link" href="/admin/disputes">Review</Link></p>
        </Card>
      </div>

      <Card title="Latest payment records">
        {recentPayments.rows.length === 0 ? <Empty title="No payments recorded" hint="Verified payments appear here once a payment provider is connected." /> : (
          <Table head={["Booking", "Method", "Amount", "Status", "Provider reference", "Paid at"]}>
            {recentPayments.rows.map((p) => <tr key={p.id}><td><Link className="ca-link" href={`/admin/bookings/${p.booking_id}`}>{customers.get(p.booking_id)?.booking_code ?? "Booking"}</Link></td><td>{label(p.method)}</td><td>{fmtMoney(p.amount_mad)}</td><td><Pill value={p.status} /></td><td>{p.provider_reference ?? "—"}</td><td>{p.paid_at ? fmtDateTime(p.paid_at) : fmtDate(p.created_at)}</td></tr>)}
          </Table>
        )}
      </Card>
    </div>
  );
}

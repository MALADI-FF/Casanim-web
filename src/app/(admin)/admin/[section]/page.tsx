/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { moderateReview, resolveDispute, reviewPartnerApplication, setFacilityStatus, updateSupportTicket } from "@/modules/admin/actions/management";

const sections: Record<string, { title: string; description: string; table: string; columns: string[]; order: string }> = {
  bookings: { title: "Bookings", description: "Monitor reservations and their lifecycle across all facilities.", table: "bookings", columns: ["booking_code","status","payment_method","payment_status","starts_at","total_customer_mad"], order: "created_at" },
  partners: { title: "Partner applications", description: "Review applications and record vetting decisions. Partner account provisioning follows the approval workflow.", table: "partner_applications", columns: ["business_name","applicant_name","city","email","phone","status","created_at"], order: "created_at" },
  facilities: { title: "Facilities", description: "Review facility status, listing quality and verification.", table: "facilities", columns: ["name","neighborhood","city","status","verification_method","created_at"], order: "created_at" },
  pitches: { title: "Pitches", description: "Review pitch formats, prices, listing status and facility assignments.", table: "pitches", columns: ["name","category","status","base_price_mad","currency","available_durations_minutes","facility_id"], order: "created_at" },
  pricing: { title: "Pricing rules", description: "Review pitch duration pricing and effective date ranges.", table: "pitch_pricing", columns: ["pitch_id","duration_minutes","price_mad","valid_from","valid_until","created_at"], order: "created_at" },
  availability: { title: "Availability rules", description: "Review recurring opening hours and slot intervals across pitches.", table: "pitch_availability_rules", columns: ["pitch_id","weekday","opens_at","closes_at","slot_interval_minutes","is_active"], order: "weekday" },
  customers: { title: "Customers", description: "Customer profiles and account status.", table: "profiles", columns: ["full_name","email","phone_e164","role","status","created_at"], order: "created_at" },
  finance: { title: "Finance", description: "Verified payments, refunds and partner settlement records.", table: "payments", columns: ["booking_id","method","status","amount_mad","provider","provider_reference","paid_at"], order: "created_at" },
  reviews: { title: "Reviews", description: "Published and moderated customer feedback.", table: "reviews", columns: ["pitch_id","customer_id","pitch_rating","facility_rating","comment","status","created_at"], order: "created_at" },
  disputes: { title: "Disputes", description: "Investigate booking appeals and record resolution outcomes.", table: "disputes", columns: ["booking_id","customer_id","category","description","status","assigned_admin","created_at"], order: "created_at" },
  support: { title: "Support tickets", description: "Customer and partner support requests.", table: "support_tickets", columns: ["subject","category","priority","status","requester_id","partner_account_id","created_at"], order: "created_at" },
  notifications: { title: "Notifications", description: "Review notification delivery records.", table: "notifications", columns: ["user_id","notification_type","title","body","read_at","created_at"], order: "created_at" },
  performance: { title: "Partner performance", description: "Facility operations and quality signals. Disputed incidents should not count until resolved.", table: "maintenance_reports", columns: ["facility_id","pitch_id","reason","expected_reopen_at","status","created_at"], order: "created_at" },
  "audit-logs": { title: "Audit log", description: "Trace sensitive administrative and operational changes.", table: "audit_logs", columns: ["actor_id","action","entity_type","entity_id","created_at"], order: "created_at" },
  settings: { title: "Platform settings", description: "Operational rules and monetisation settings. Changes must be deliberate and auditable.", table: "platform_settings", columns: ["key","value","description","updated_at"], order: "updated_at" },
};

function display(value: unknown, key: string) {
  if (value === null || value === undefined || value === "") return "—";
  if (key.endsWith("_at") || key === "starts_at" || key === "expected_reopen_at") {
    const d = new Date(String(value));
    return Number.isNaN(d.valueOf()) ? String(value) : d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" });
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const config = sections[section];
  if (!config) notFound();
  const supabase = await createClient();
  const { data, error } = await (supabase as any).from(config.table).select("*").order(config.order, { ascending: false }).limit(100);
  return <div>
    <div className="ca-heading"><div><p className="ca-eyebrow">PLATFORM MANAGEMENT</p><h1>{config.title}</h1><p className="ca-subtitle">{config.description}</p></div><Link href="/admin" className="ca-link">← Overview</Link></div>
    <section className="ca-card">
      <div className="ca-section-head"><h2 className="ca-section-title">Latest records</h2><span className="ca-muted">{error ? "Unavailable" : `${data?.length ?? 0} records shown`}</span></div>
      {error ? <div className="ca-error">This data could not be loaded with the current database permissions. Check the table RLS policies before enabling this view.</div> :
      !data?.length ? <div className="ca-empty">No records to display yet.</div> :
      <div className="ca-table-wrap"><table className="ca-table"><thead><tr>{config.columns.map(c=><th key={c}>{c.replaceAll("_"," ")}</th>)}{["partners","facilities","reviews","disputes","support"].includes(section)&&<th>Actions</th>}</tr></thead><tbody>{data.map((row: Record<string,unknown>,i:number)=><tr key={String(row.id ?? row.key ?? i)}>{config.columns.map(c=><td key={c}>{c === "status" ? <span className={`ca-status ${String(row[c] ?? "").toLowerCase()}`}>{display(row[c],c)}</span> : c === "comment" || c === "description" || c === "body" ? <span title={display(row[c],c)}>{display(row[c],c).slice(0,90)}</span> : display(row[c],c)}</td>)}{["partners","facilities","reviews","disputes","support"].includes(section)&&<td>{section==="partners"&&(row.status==="submitted"||row.status==="contacted"||row.status==="inspection_pending")?<div className="ca-actions"><form action={reviewPartnerApplication.bind(null,String(row.id),"approved")}><button className="ca-action ca-action-primary" type="submit">Approve</button></form><form action={reviewPartnerApplication.bind(null,String(row.id),"rejected")}><button className="ca-action" type="submit">Reject</button></form></div>:section==="facilities"&&row.status!=="approved"?<form action={setFacilityStatus.bind(null,String(row.id),"approved")}><button className="ca-action ca-action-primary" type="submit">Approve listing</button></form>:section==="facilities"&&row.status==="approved"?<form action={setFacilityStatus.bind(null,String(row.id),"suspended")}><button className="ca-action" type="submit">Suspend</button></form>:section==="reviews"&&row.status==="published"?<form action={moderateReview.bind(null,String(row.id),"hidden")}><button className="ca-action" type="submit">Hide review</button></form>:section==="reviews"&&row.status==="hidden"?<form action={moderateReview.bind(null,String(row.id),"published")}><button className="ca-action ca-action-primary" type="submit">Restore</button></form>:section==="disputes"&&(row.status==="open"||row.status==="under_review")?<form className="ca-resolve-form" action={resolveDispute.bind(null,String(row.id))}><input name="resolution" placeholder="Resolution note" required/><button className="ca-action ca-action-primary" type="submit">Resolve</button></form>:section==="support"&&row.status!=="closed"&&row.status!=="resolved"?<div className="ca-actions"><form action={updateSupportTicket.bind(null,String(row.id),"in_progress")}><button className="ca-action" type="submit">In progress</button></form><form action={updateSupportTicket.bind(null,String(row.id),"resolved")}><button className="ca-action ca-action-primary" type="submit">Resolve</button></form></div>:<span className="ca-muted">—</span>}</td>}</tr>)}</tbody></table></div>}
    </section>
  </div>;
}

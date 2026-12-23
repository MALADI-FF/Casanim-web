import Link from "next/link";
import { Banknote, Building2, CalendarCheck, ClipboardCheck, Users } from "lucide-react";
import { requirePartner } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPartnerMemberships } from "@/modules/partner/data/context";

async function countBy(table: string, column: string, ids: string[]) {
  if (!ids.length) return 0;
  const supabase = await createClient();
  const { count, error } = await (supabase as any).from(table).select("*", { count: "exact", head: true }).in(column, ids);
  return error ? null : (count ?? 0);
}

export default async function PartnerOverviewPage() {
  const user = await requirePartner("/partner");
  const supabase = await createClient();
  const memberships = await getPartnerMemberships(user.id);
  const accountIds = memberships.map(m => m.partner_account_id);
  const { data: facilities, error: facilityError } = accountIds.length
    ? await (supabase as any).from("facilities").select("id,name,status,city").in("partner_account_id", accountIds)
    : { data: [], error: null };
  const facilityIds = (facilities ?? []).map((f: any) => f.id);
  const { data: pitches, error: pitchError } = facilityIds.length
    ? await (supabase as any).from("pitches").select("id,name,facility_id,status,base_price_mad").in("facility_id", facilityIds)
    : { data: [], error: null };
  const pitchIds = (pitches ?? []).map((p: any) => p.id);
  const [bookingCount, activePitchCount, pendingBookings, ledgerRows] = await Promise.all([
    countBy("bookings", "pitch_id", pitchIds),
    Promise.resolve((pitches ?? []).filter((p: any) => p.status === "published").length),
    (async()=>{if(!pitchIds.length)return 0;const {count,error}=await (supabase as any).from("bookings").select("*",{count:"exact",head:true}).in("pitch_id",pitchIds).eq("status","pending_confirmation");return error?null:count??0;})(),
    memberships.some(m=>m.member_role==="manager") ? (async()=>{const {data,error}=await (supabase as any).from("financial_ledger").select("amount_mad,entry_type").in("partner_account_id",accountIds).limit(200);return error?null:data??[];})() : Promise.resolve(null),
  ]);
  const revenue = Array.isArray(ledgerRows) ? ledgerRows.reduce((sum:number,row:any)=>sum + Number(row.amount_mad ?? 0),0) : null;
  const cards = [
    {label:"Facilities",value:facilities?.length ?? 0,foot:"Facilities in your account",icon:Building2},
    {label:"Published pitches",value:activePitchCount,foot:"Currently listed for customers",icon:ClipboardCheck},
    {label:"Bookings",value:bookingCount,foot:"Bookings across your pitches",icon:CalendarCheck},
    {label:"Awaiting confirmation",value:pendingBookings,foot:"Pay-at-facility requests",icon:Users},
  ];
  return <div>
    <div className="cp-heading"><div><p className="cp-eyebrow">PARTNER OVERVIEW</p><h1>Welcome back.</h1><p className="cp-subtitle">A clear view of your facilities and daily operations.</p></div><span className="cp-muted">Casablanca · Africa/Casablanca</span></div>
    <div className="cp-grid">{cards.map(c=><section className="cp-card" key={c.label}><div className="cp-stat-top"><span>{c.label}</span><span className="cp-stat-icon"><c.icon size={16}/></span></div><div className="cp-stat-value">{c.value===null?"—":c.value.toLocaleString("en-US")}</div><div className="cp-stat-foot">{c.foot}</div></section>)}</div>
    <div className="cp-two-col">
      <section className="cp-card"><div className="cp-section-head"><h2 className="cp-section-title">Your facilities</h2><Link href="/partner/facilities" className="cp-muted">Manage facilities →</Link></div>
        {facilityError ? <div className="cp-error">Facilities could not be loaded. Check partner access permissions.</div> : !facilities?.length ? <div className="cp-empty">No facilities are assigned to this partner account yet.</div> : <div className="cp-list">{facilities.map((f:any)=><div className="cp-list-row" key={f.id}><span><b>{f.name}</b><br/><span className="cp-muted">{f.city}</span></span><span className={`cp-status ${f.status}`}>{f.status.replaceAll("_"," ")}</span></div>)}</div>}
      </section>
      <section className="cp-card"><div className="cp-section-head"><h2 className="cp-section-title">Quick actions</h2><Building2 size={17}/></div>
        <div className="cp-list">
          <div className="cp-list-row"><span>Review incoming booking requests</span><Link href="/partner/bookings">Open →</Link></div>
          <div className="cp-list-row"><span>Manage availability and pitches</span><Link href="/partner/facilities">Open →</Link></div>
          <div className="cp-list-row"><span>Check in a customer</span><Link href="/partner/check-in">Open →</Link></div>
          <div className="cp-list-row"><span>Report maintenance</span><Link href="/partner/maintenance">Open →</Link></div>
        </div>
        {memberships.some(m=>m.member_role==="manager") && <p className="cp-note"><Banknote size={12} style={{display:"inline",verticalAlign:"middle"}}/> Financial figures are available in your finance area. Staff accounts do not receive financial access by default.</p>}
      </section>
    </div>
    {(facilityError || pitchError) && <p className="cp-note">Some operational data is unavailable. No placeholder figures are shown.</p>}
  </div>;
}

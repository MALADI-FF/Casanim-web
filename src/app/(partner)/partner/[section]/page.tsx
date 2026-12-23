/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requirePartner } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getPartnerMemberships } from "@/modules/partner/data/context";
import { checkInPartnerBooking, decidePartnerBooking } from "@/modules/partner/actions/bookings";

const sections: Record<string,{title:string;description:string;table:string;columns:string[];order:string;permission?:string}> = {
  bookings:{title:"Bookings",description:"Manage incoming requests and follow the status of reservations for your pitches.",table:"bookings",columns:["booking_code","pitch_id","starts_at","ends_at","status","payment_method","payment_status","total_customer_mad"],order:"created_at"},
  facilities:{title:"Facilities",description:"Review your assigned facilities. Changes to listing-critical information may require CASANIM approval.",table:"facilities",columns:["name","neighborhood","city","status","verification_method","created_at"],order:"created_at"},
  pitches:{title:"Pitches",description:"Review pitch formats, pricing and publication status for your assigned facilities.",table:"pitches",columns:["name","category","status","base_price_mad","currency","available_durations_minutes","facility_id"],order:"created_at"},
  pricing:{title:"Pricing",description:"Review price rules and durations assigned to your pitches. Price changes require the appropriate facility permission.",table:"pitch_pricing",columns:["pitch_id","duration_minutes","price_mad","valid_from","valid_until","created_at"],order:"created_at"},
  availability:{title:"Availability",description:"Review weekly opening hours and slot intervals. Changes require the manage-availability permission.",table:"pitch_availability_rules",columns:["pitch_id","weekday","opens_at","closes_at","slot_interval_minutes","is_active"],order:"weekday"},
  finance:{title:"Finance",description:"Your partner ledger and settlement history. Read-only financial records are protected by partner-manager permissions.",table:"financial_ledger",columns:["booking_id","entry_type","amount_mad","currency","description","external_reference","created_at"],order:"created_at",permission:"finance"},
  reviews:{title:"Customer reviews",description:"Read customer feedback and follow up through the permitted partner response workflow.",table:"reviews",columns:["pitch_id","pitch_rating","facility_rating","comment","status","created_at"],order:"created_at"},
  maintenance:{title:"Maintenance reports",description:"Track facility and pitch maintenance reports and expected reopening.",table:"maintenance_reports",columns:["facility_id","pitch_id","reason","expected_reopen_at","status","created_at"],order:"created_at"},
  staff:{title:"Staff & access",description:"Review staff membership and facility assignments for your partner account.",table:"partner_memberships",columns:["user_id","member_role","permissions","is_active","created_at"],order:"created_at",permission:"manager"},
  support:{title:"Partner support",description:"Track support requests linked to your partner account.",table:"support_tickets",columns:["subject","category","priority","status","created_at"],order:"created_at"},
  "check-in":{title:"Reception & check-in",description:"Find today's bookings and mark arrivals using the secure check-in action.",table:"bookings",columns:["booking_code","pitch_id","starts_at","ends_at","status","payment_method"],order:"starts_at"},
};

function display(v:unknown,k:string){if(v===null||v===undefined||v==="")return "—";if(k.endsWith("_at")){const d=new Date(String(v));return Number.isNaN(d.valueOf())?String(v):d.toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Casablanca"});}return typeof v==="object"?JSON.stringify(v):String(v);}

export default async function PartnerSectionPage({params}:{params:Promise<{section:string}>}) {
  const {section}=await params;const config=sections[section];if(!config)notFound();
  const user=await requirePartner(`/partner/${section}`);
  const memberships=await getPartnerMemberships(user.id);
  if(config.permission==="manager"&&!memberships.some(m=>m.member_role==="manager"))redirect("/forbidden");
  if(config.permission==="finance"&&!memberships.some(m=>m.member_role==="manager"))redirect("/forbidden");
  const accountIds=memberships.map(m=>m.partner_account_id);
  const supabase=await createClient();
  let query=(supabase as any).from(config.table).select("*").order(config.order,{ascending:false}).limit(100);
  if(["facilities","pitches","partner_memberships","financial_ledger","support_tickets"].includes(config.table)) {
    if(config.table==="facilities"||config.table==="support_tickets") query=query.in("partner_account_id",accountIds);
    if(config.table==="pitches") { const {data:facilityRows}=await (supabase as any).from("facilities").select("id").in("partner_account_id",accountIds); const ids=(facilityRows??[]).map((f:any)=>f.id); query=ids.length?query.in("facility_id",ids):query.eq("facility_id","00000000-0000-0000-0000-000000000000"); }
    if(config.table==="partner_memberships"||config.table==="financial_ledger") query=query.in("partner_account_id",accountIds);
  } else if(["bookings","reviews","maintenance_reports","pitch_pricing","pitch_availability_rules","pitch_blocks"].includes(config.table)) {
    const {data:facilityRows}=await (supabase as any).from("facilities").select("id").in("partner_account_id",accountIds);
    const facilityIds=(facilityRows??[]).map((f:any)=>f.id);
    const {data:pitchRows}=facilityIds.length?await (supabase as any).from("pitches").select("id").in("facility_id",facilityIds):{data:[]};
    const pitchIds=(pitchRows??[]).map((p:any)=>p.id);
    query=pitchIds.length?query.in("pitch_id",pitchIds):query.eq("pitch_id","00000000-0000-0000-0000-000000000000");
  }
  const {data,error}=await query;
  return <div>
    <div className="cp-heading"><div><p className="cp-eyebrow">PARTNER OPERATIONS</p><h1>{config.title}</h1><p className="cp-subtitle">{config.description}</p></div><Link href="/partner" className="cp-muted">← Overview</Link></div>
    <section className="cp-card"><div className="cp-section-head"><h2 className="cp-section-title">Latest records</h2><span className="cp-muted">{error?"Unavailable":`${data?.length??0} records shown`}</span></div>
      {error?<div className="cp-error">This data could not be loaded with your current partner permissions.</div>:!data?.length?<div className="cp-empty">No records to display yet.</div>:<div className="cp-table-wrap"><table className="cp-table"><thead><tr>{config.columns.map(c=><th key={c}>{c.replaceAll("_"," ")}</th>)}{(section==="bookings"||section==="check-in")&&<th>Action</th>}</tr></thead><tbody>{data.map((row:Record<string,unknown>,i:number)=><tr key={String(row.id??row.key??i)}>{config.columns.map(c=><td key={c}>{c==="status"?<span className={`cp-status ${String(row[c]??"").toLowerCase()}`}>{display(row[c],c)}</span>:display(row[c],c)}</td>)}{(section==="bookings"||section==="check-in")&&<td>{section==="bookings"&&row.status==="pending_confirmation"?<div className="cp-actions"><form action={decidePartnerBooking.bind(null,String(row.id),true)}><button className="cp-action cp-action-primary" type="submit">Confirm</button></form><form action={decidePartnerBooking.bind(null,String(row.id),false)}><button className="cp-action" type="submit">Decline</button></form></div>:section==="check-in"&&row.status==="confirmed"?<form action={checkInPartnerBooking.bind(null,String(row.id))}><button className="cp-action cp-action-primary" type="submit">Check in</button></form>:<span className="cp-muted">—</span>}</td>}</tr>)}</tbody></table></div>}
    </section>
    <p className="cp-note">Booking confirmations, declines and check-ins call permission-checked Supabase RPCs. Other management actions will be enabled only when their matching secure operations are available.</p>
  </div>;
}

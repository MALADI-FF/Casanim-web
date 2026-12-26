"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/session";
import { client } from "@/modules/admin/lib/db";

export interface ActionResult {
  ok: boolean;
  message: string;
}

/**
 * Allow-list of administrative database functions (see supabase/migrations/*_admin_dashboard_rpcs.sql).
 * Each function re-checks `private.is_admin()` in the database and writes an audit_logs row, so
 * this list is a second layer, not the only one.
 */
const FUNCTIONS: Record<string, { args: string[]; ok: string }> = {
  admin_set_facility_status: { args: ["p_facility_id", "p_status", "p_note"], ok: "Facility status updated." },
  admin_update_facility: { args: ["p_facility_id", "p_changes"], ok: "Facility details saved." },
  admin_set_pitch_status: { args: ["p_pitch_id", "p_status"], ok: "Pitch status updated." },
  admin_set_pitch_category: { args: ["p_pitch_id", "p_category"], ok: "Pitch category updated." },
  admin_review_pitch_photo: { args: ["p_photo_id", "p_decision"], ok: "Photo decision saved." },
  admin_set_partner_status: { args: ["p_partner_id", "p_status", "p_note"], ok: "Partner account updated." },
  admin_review_partner_application: { args: ["p_id", "p_status", "p_notes"], ok: "Application decision recorded." },
  admin_set_account_status: { args: ["p_user_id", "p_status", "p_reason"], ok: "Account status updated." },
  admin_clear_incident: { args: ["p_incident_id", "p_note"], ok: "Incident cleared." },
  admin_add_booking_note: { args: ["p_booking_id", "p_note"], ok: "Note added to the booking history." },
  admin_flag_booking_review: { args: ["p_booking_id", "p_reason"], ok: "Booking placed under review." },
  admin_resolve_booking_review: { args: ["p_booking_id", "p_outcome", "p_note"], ok: "Booking review resolved." },
  admin_cancel_booking: { args: ["p_booking_id", "p_reason"], ok: "Booking cancelled." },
  admin_set_review_status: { args: ["p_review_id", "p_status", "p_note"], ok: "Review updated." },
  admin_update_dispute: { args: ["p_dispute_id", "p_status", "p_resolution"], ok: "Dispute updated." },
  admin_assign_ticket: { args: ["p_ticket_id", "p_admin_id"], ok: "Ticket assignment updated." },
  admin_set_ticket_status: { args: ["p_ticket_id", "p_status", "p_priority"], ok: "Ticket updated." },
  admin_reply_ticket: { args: ["p_ticket_id", "p_message"], ok: "Reply sent." },
  admin_set_setting: { args: ["p_key", "p_value"], ok: "Setting saved." },
};

const AMENITY_SPLIT = /[,\n]/;

function buildArgs(fn: string, formData: FormData): Record<string, unknown> | string {
  const spec = FUNCTIONS[fn];
  if (!spec) return "Unknown administrative action.";
  const args: Record<string, unknown> = {};
  for (const name of spec.args) {
    const raw = formData.get(name);
    args[name] = typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null;
  }
  if (fn === "admin_update_facility") {
    const changes: Record<string, unknown> = {};
    for (const key of ["name", "description", "address", "neighborhood", "city", "contact_phone"]) {
      const v = formData.get(key);
      if (typeof v === "string") changes[key] = v;
    }
    const amenities = formData.get("amenities");
    if (typeof amenities === "string") changes.amenities = amenities.split(AMENITY_SPLIT).map((s) => s.trim()).filter(Boolean);
    args.p_changes = changes;
  }
  if (fn === "admin_set_setting") {
    const text = formData.get("p_value");
    if (typeof text !== "string" || !text.trim()) return "Enter a value.";
    try {
      args.p_value = JSON.parse(text);
    } catch {
      return "The value must be valid JSON (for example 12, \"commission\" or [60]).";
    }
  }
  return args;
}

function friendly(error: { code?: string; message?: string }): string {
  if (error.code === "PGRST202" || /could not find the function/i.test(error.message ?? ""))
    return "The admin database functions are not installed yet. Apply supabase/migrations/20261224090000_admin_dashboard_rpcs.sql first.";
  if (error.code === "42501") return "You do not have permission to do this.";
  if (error.code === "22023" || error.code === "P0002") return error.message ?? "The request was rejected.";
  console.error("[admin action]", error.code, error.message);
  return "The operation failed. Nothing was changed.";
}

/** One server action for every administrative write. Re-verifies the super_admin role on the server. */
export async function submitAdminAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireSuperAdmin("/admin");
  const fn = String(formData.get("_fn") ?? "");
  const args = buildArgs(fn, formData);
  if (typeof args === "string") return { ok: false, message: args };
  try {
    const supabase = await client();
    const { error } = await supabase.rpc(fn, args);
    if (error) return { ok: false, message: friendly(error) };
  } catch (e) {
    console.error("[admin action]", e);
    return { ok: false, message: "The operation failed. Nothing was changed." };
  }
  revalidatePath("/admin", "layout");
  return { ok: true, message: FUNCTIONS[fn]?.ok ?? "Saved." };
}

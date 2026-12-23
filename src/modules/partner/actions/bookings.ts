"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function decidePartnerBooking(bookingId: string, accept: boolean, _formData: FormData) {
  const user = await getSessionUser();
  if (!user || !["partner_manager", "partner_staff", "super_admin"].includes(user.role)) {
    return { ok: false, message: "You do not have permission to manage bookings." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("partner_confirm_booking", {
    p_booking_id: bookingId,
    p_accept: accept,
    p_reason: accept ? null : "Declined by the facility",
  });
  if (error) return { ok: false, message: "The booking could not be updated. Check the booking deadline and your facility permissions." };
  revalidatePath("/partner");
  revalidatePath("/partner/bookings");
  return { ok: true };
}

export async function checkInPartnerBooking(bookingId: string, _formData: FormData) {
  const user = await getSessionUser();
  if (!user || !["partner_manager", "partner_staff", "super_admin"].includes(user.role)) {
    return { ok: false, message: "You do not have permission to check in bookings." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("partner_check_in", { p_booking_id: bookingId });
  if (error) return { ok: false, message: "Check-in was not recorded. Confirm the booking, arrival window and facility access." };
  revalidatePath("/partner");
  revalidatePath("/partner/bookings");
  revalidatePath("/partner/check-in");
  return { ok: true };
}

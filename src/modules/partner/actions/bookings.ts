"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function decidePartnerBooking(bookingId: string, accept: boolean, _formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || (user.role !== "partner_manager" && user.role !== "partner_staff" && user.role !== "super_admin")) {
    throw new Error("You do not have permission to manage bookings.");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("partner_confirm_booking", {
    p_booking_id: bookingId,
    p_accept: accept,
    p_reason: accept ? null : "Declined by the facility",
  });
  if (error) throw new Error("The booking could not be updated. Check the booking deadline and your facility permissions.");
  revalidatePath("/partner");
  revalidatePath("/partner/bookings");
}

export async function checkInPartnerBooking(bookingId: string, _formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user || !["partner_manager", "partner_staff", "super_admin"].includes(user.role)) {
    throw new Error("You do not have permission to check in bookings.");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("partner_check_in", { p_booking_id: bookingId });
  if (error) throw new Error("Check-in was not recorded. Confirm the booking, arrival window and facility access.");
  revalidatePath("/partner");
  revalidatePath("/partner/bookings");
  revalidatePath("/partner/check-in");
}

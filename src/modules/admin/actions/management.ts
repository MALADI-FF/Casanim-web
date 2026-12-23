/* eslint-disable @typescript-eslint/no-explicit-any */
"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function reviewPartnerApplication(id: string, status: "approved" | "rejected", _formData: FormData): Promise<void> {
  const admin = await requireSuperAdmin("/admin/partners");
  const supabase = await createClient();
  const { error } = await (supabase as any).from("partner_applications")
    .update({ status, assigned_admin: admin.id, decision_notes: status === "approved" ? "Approved by CASANIM administration." : "Rejected by CASANIM administration." })
    .eq("id", id);
  if (error) throw new Error("Could not update this application.");
  revalidatePath("/admin/partners");
  revalidatePath("/admin");
}

export async function setFacilityStatus(id: string, status: "approved" | "suspended" | "rejected", _formData: FormData): Promise<void> {
  const admin = await requireSuperAdmin("/admin/facilities");
  const supabase = await createClient();
  const patch: Record<string, unknown> = { status };
  if (status === "approved") { patch.verified_by = admin.id; patch.verified_at = new Date().toISOString(); }
  const { error } = await (supabase as any).from("facilities").update(patch).eq("id", id);
  if (error) throw new Error("Could not update this facility.");
  revalidatePath("/admin/facilities");
  revalidatePath("/admin");
}

export async function moderateReview(id: string, status: "published" | "hidden", _formData: FormData): Promise<void> {
  await requireSuperAdmin("/admin/reviews");
  const supabase = await createClient();
  const { error } = await (supabase as any).from("reviews").update({ status }).eq("id", id);
  if (error) throw new Error("Could not update this review.");
  revalidatePath("/admin/reviews");
}

export async function resolveDispute(id: string, formData: FormData): Promise<void> {
  const admin = await requireSuperAdmin("/admin/disputes");
  const resolution = String(formData.get("resolution") ?? "").trim();
  if (!resolution) throw new Error("Add a resolution note before closing the dispute.");
  const supabase = await createClient();
  const { error } = await (supabase as any).from("disputes")
    .update({ status: "resolved", resolution, assigned_admin: admin.id, resolved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error("Could not resolve this dispute.");
  revalidatePath("/admin/disputes");
  revalidatePath("/admin/bookings");
}

export async function updateSupportTicket(id: string, status: "in_progress" | "resolved" | "closed", _formData: FormData): Promise<void> {
  await requireSuperAdmin("/admin/support");
  const supabase = await createClient();
  const { error } = await (supabase as any).from("support_tickets").update({ status }).eq("id", id);
  if (error) throw new Error("Could not update this support ticket.");
  revalidatePath("/admin/support");
}

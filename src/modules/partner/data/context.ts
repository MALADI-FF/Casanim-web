/* eslint-disable @typescript-eslint/no-explicit-any */
import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface PartnerMembership {
  id: string;
  partner_account_id: string;
  member_role: "manager" | "staff";
  permissions: Record<string, boolean>;
  partner_accounts: { display_name: string; status: string } | null;
}

export async function getPartnerMemberships(userId: string): Promise<PartnerMembership[]> {
  const supabase = await createClient();
  const { data, error } = await (supabase as any)
    .from("partner_memberships")
    .select("id,partner_account_id,member_role,permissions,partner_accounts(display_name,status)")
    .eq("user_id", userId)
    .eq("is_active", true);
  if (error || !data) return [];
  return data as PartnerMembership[];
}

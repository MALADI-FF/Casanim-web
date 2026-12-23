import "server-only";
import { unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/session";
import type { SessionUser } from "@/lib/auth/types";
import type { ActionState, ErrorCode, Result } from "../data/result";

export const fail = (code: ErrorCode, fieldErrors?: Record<string, string>): ActionState => ({
  status: "error",
  code,
  fieldErrors,
});

export const success = (
  messageKey?: string,
  data?: Record<string, string | number | boolean | null>,
): ActionState => ({ status: "success", messageKey, data });

export function fromResult(result: Result<unknown>, messageKey?: string): ActionState {
  return result.ok ? success(messageKey) : fail(result.error.code);
}

/** Refreshes every cached customer view (header bell, account pages, pitch pages). */
export function refreshAll() {
  revalidatePath("/", "layout");
}

/**
 * Runs an action for the signed-in CUSTOMER. Authorization is enforced here on the server;
 * UI visibility is never trusted. Redirects thrown inside `fn` are propagated.
 */
export async function withCustomer(fn: (user: SessionUser) => Promise<ActionState>): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return fail("UNAUTHENTICATED");
  if (user.role !== "customer") return fail("FORBIDDEN");
  try {
    return await fn(user);
  } catch (e) {
    unstable_rethrow(e);
    console.error("[customer action]", e);
    return fail("UNKNOWN");
  }
}

export const str = (fd: FormData, key: string): string => {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
};

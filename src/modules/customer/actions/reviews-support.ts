"use server";

import { redirect } from "next/navigation";
import { isDemoMode } from "@/lib/config/data-mode";
import { getRepository } from "../data";
import type { ActionState } from "../data/result";
import { fail, fromResult, refreshAll, str, success, withCustomer } from "./utils";

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 1_500_000;

/**
 * Review photos belong in Supabase Storage. The bucket and policies are not defined yet, so outside
 * demo mode an upload is refused with NOT_CONNECTED rather than silently dropped.
 */
async function resolvePhotos(fd: FormData): Promise<string[] | "not_connected" | "invalid"> {
  const kept = fd.getAll("keepPhoto").filter((v): v is string => typeof v === "string" && v.length > 0);
  const files = fd.getAll("photos").filter((v): v is File => v instanceof File && v.size > 0);
  if (kept.length + files.length > MAX_PHOTOS) return "invalid";
  if (files.length === 0) return kept;
  if (!isDemoMode()) return "not_connected";
  const urls: string[] = [];
  for (const f of files) {
    if (!f.type.startsWith("image/") || f.size > MAX_PHOTO_BYTES) return "invalid";
    urls.push(`data:${f.type};base64,${Buffer.from(await f.arrayBuffer()).toString("base64")}`);
  }
  return [...kept, ...urls];
}

export async function submitReviewAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const bookingReference = str(fd, "bookingReference");
    const pitchRating = Number(str(fd, "pitchRating"));
    const facilityRating = Number(str(fd, "facilityRating"));
    const comment = str(fd, "comment");
    const valid = (n: number) => Number.isInteger(n) && n >= 1 && n <= 5;
    if (!bookingReference || !valid(pitchRating) || !valid(facilityRating) || comment.length > 1200) {
      return fail("VALIDATION", { rating: "reviews.pickRating" });
    }
    const photos = await resolvePhotos(fd);
    if (photos === "invalid") return fail("VALIDATION", { photos: "reviews.photos.tooMany" });
    if (photos === "not_connected") return fail("NOT_CONNECTED");

    const result = await getRepository().upsertReview(user.id, {
      bookingReference,
      authorName: user.fullName.split(" ")[0] || "CASANIM",
      pitchRating,
      facilityRating,
      comment,
      photos,
    });
    refreshAll();
    return fromResult(result, "reviews.published");
  });
}

/* ------------------------------------------------------------- reliability */

export async function submitReasonAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const incidentId = str(fd, "incidentId");
    const reason = str(fd, "reason");
    if (!incidentId || reason.length < 3 || reason.length > 800) return fail("VALIDATION");
    const result = await getRepository().submitIncidentReason(user.id, incidentId, reason);
    refreshAll();
    return fromResult(result, "pen.reason.sent");
  });
}

export async function payDebtAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const debtId = str(fd, "debtId");
    if (!debtId) return fail("VALIDATION");
    const result = await getRepository().startDebtPayment(user.id, debtId);
    if (!result.ok) return fail(result.error.code);
    refreshAll();
    if (result.data.next.type === "redirect") redirect(result.data.next.url);
    return success("pen.debt.paidOk");
  });
}

/* ----------------------------------------------------------- notifications */

export async function markNotificationsReadAction(id?: string): Promise<void> {
  await withCustomer(async (user) => {
    await getRepository().markNotificationsRead(user.id, id ? [id] : "all");
    refreshAll();
    return success();
  });
}

/* ----------------------------------------------------------------- support */

export async function sendSupportMessageAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const threadId = str(fd, "threadId");
    const text = str(fd, "text");
    if (!threadId || text.length < 1 || text.length > 2000) return fail("VALIDATION");
    const result = await getRepository().sendSupportMessage(user.id, { threadId, text });
    refreshAll();
    return result.ok ? success() : fail(result.error.code);
  });
}

export async function escalateTicketAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const threadId = str(fd, "threadId");
    if (!threadId) return fail("VALIDATION");
    const result = await getRepository().escalateToTicket(user.id, threadId);
    refreshAll();
    return result.ok ? success(undefined, { ticket: result.data.reference }) : fail(result.error.code);
  });
}

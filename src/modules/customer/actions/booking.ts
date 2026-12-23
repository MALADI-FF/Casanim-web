"use server";

import { redirect } from "next/navigation";
import { isValidDate, isValidTime } from "../domain/booking-rules";
import type { PaymentMethod } from "../domain/types";
import { getRepository } from "../data";
import type { ActionState } from "../data/result";
import { fail, fromResult, refreshAll, str, success, withCustomer } from "./utils";

/** Final step of the booking flow. Server re-validates everything; the UI is never trusted. */
export async function createBookingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const pitchId = str(fd, "pitchId");
    const date = str(fd, "date");
    const start = str(fd, "start");
    const method = str(fd, "paymentMethod");
    if (!pitchId || !isValidDate(date) || !isValidTime(start)) return fail("VALIDATION");
    if (method !== "online_card" && method !== "pay_at_facility") return fail("VALIDATION");
    if (fd.get("accept") !== "on") return fail("TERMS_NOT_ACCEPTED");
    if (!user.phoneVerified) return fail("PHONE_NOT_VERIFIED");

    const result = await getRepository().createBooking(user.id, {
      pitchId,
      date,
      start,
      paymentMethod: method as PaymentMethod,
      acceptedCancellationTerms: true,
    });
    if (!result.ok) return fail(result.error.code);
    refreshAll();
    const { booking, next, simulated } = result.data;
    // Online payments: the provider's redirect URL (once connected). Confirmation still comes from the provider.
    if (next.type === "redirect") redirect(next.url);
    redirect(`/account/bookings/${booking.reference}?new=1${simulated ? "&sim=1" : ""}`);
  });
}

export async function cancelBookingAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const reference = str(fd, "reference");
    if (!reference) return fail("VALIDATION");
    const result = await getRepository().cancelBooking(user.id, reference);
    refreshAll();
    return fromResult(result, "bd.cancelled.ok");
  });
}

export async function requestModificationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const reference = str(fd, "reference");
    const date = str(fd, "date");
    const start = str(fd, "start");
    if (!reference || !isValidDate(date) || !isValidTime(start)) return fail("VALIDATION");
    const result = await getRepository().requestModification(user.id, reference, { date, start });
    refreshAll();
    return fromResult(result, "bd.mod.sent");
  });
}

/** The customer must explicitly accept or decline a facility-proposed change. */
export async function respondModificationAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const reference = str(fd, "reference");
    const decision = str(fd, "decision");
    if (!reference || (decision !== "accept" && decision !== "decline")) return fail("VALIDATION");
    const result = await getRepository().respondToModification(user.id, reference, decision === "accept");
    refreshAll();
    return fromResult(result, decision === "accept" ? "bd.mod.accepted" : "bd.mod.declined");
  });
}

export async function openAppealAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const reference = str(fd, "reference");
    const message = str(fd, "message");
    if (!reference || message.length < 10 || message.length > 1500) return fail("VALIDATION");
    const result = await getRepository().openAppeal(user.id, reference, message);
    refreshAll();
    return result.ok ? success("bd.appeal.sent") : fail(result.error.code);
  });
}

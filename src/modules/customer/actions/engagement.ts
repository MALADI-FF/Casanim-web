"use server";

import { addMinutesToTime, isValidDate, isValidTime, weekdayOf } from "../domain/booking-rules";
import { getRepository } from "../data";
import type { ActionState } from "../data/result";
import { fail, fromResult, refreshAll, str, success, withCustomer } from "./utils";

/** Saving a favourite NEVER reserves a slot. */
export async function togglePitchFavouriteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const pitchId = str(fd, "pitchId");
    const favouriteId = str(fd, "favouriteId");
    const repo = getRepository();
    const result = favouriteId
      ? await repo.removeFavourite(user.id, favouriteId)
      : await repo.addFavourite(user.id, { kind: "pitch", pitchId });
    refreshAll();
    return fromResult(result);
  });
}

export async function saveSlotFavouriteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const pitchId = str(fd, "pitchId");
    const date = str(fd, "date");
    const start = str(fd, "start");
    if (!pitchId || !isValidDate(date) || !isValidTime(start)) return fail("VALIDATION");
    const result = await getRepository().addFavourite(user.id, {
      kind: "slot",
      pitchId,
      weekday: weekdayOf(date),
      start,
      end: addMinutesToTime(start, 60),
    });
    refreshAll();
    return fromResult(result, "pitch.fav.slotSaved");
  });
}

export async function saveIntervalFavouriteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const pitchId = str(fd, "pitchId");
    const from = str(fd, "from");
    const to = str(fd, "to");
    const weekdayRaw = str(fd, "weekday");
    if (!pitchId || !isValidTime(from) || !isValidTime(to) || from >= to) return fail("VALIDATION");
    const weekday = weekdayRaw === "" ? null : Number(weekdayRaw);
    if (weekday !== null && !(weekday >= 0 && weekday <= 6)) return fail("VALIDATION");
    const result = await getRepository().addFavourite(user.id, { kind: "interval", pitchId, weekday, start: from, end: to });
    refreshAll();
    return fromResult(result, "success.saved");
  });
}

export async function removeFavouriteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const id = str(fd, "id");
    if (!id) return fail("VALIDATION");
    const result = await getRepository().removeFavourite(user.id, id);
    refreshAll();
    return fromResult(result, "fav.removed");
  });
}

export async function createAlertAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const pitchId = str(fd, "pitchId");
    const date = str(fd, "date");
    const from = str(fd, "from");
    const to = str(fd, "to");
    if (!pitchId || !isValidTime(from) || !isValidTime(to) || from >= to) return fail("VALIDATION");
    if (date && !isValidDate(date)) return fail("VALIDATION");
    const result = await getRepository().createAlert(user.id, {
      pitchId,
      date: date || null,
      weekday: null,
      from,
      to,
    });
    refreshAll();
    return fromResult(result, "pitch.alert.created");
  });
}

export async function setAlertActiveAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const id = str(fd, "id");
    if (!id) return fail("VALIDATION");
    const result = await getRepository().setAlertActive(user.id, id, str(fd, "active") === "1");
    refreshAll();
    return fromResult(result);
  });
}

export async function deleteAlertAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const id = str(fd, "id");
    if (!id) return fail("VALIDATION");
    const result = await getRepository().deleteAlert(user.id, id);
    refreshAll();
    return fromResult(result, "fav.removed");
  });
}

/** Joining a waitlist does NOT reserve the slot. */
export async function joinWaitlistAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const pitchId = str(fd, "pitchId");
    const date = str(fd, "date");
    const start = str(fd, "start");
    if (!pitchId || !isValidDate(date) || !isValidTime(start)) return fail("VALIDATION");
    const result = await getRepository().joinWaitlist(user.id, { pitchId, date, start });
    refreshAll();
    return result.ok ? success("pitch.waitlist.joined") : fail(result.error.code);
  });
}

export async function leaveWaitlistAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return withCustomer(async (user) => {
    const id = str(fd, "id");
    if (!id) return fail("VALIDATION");
    const result = await getRepository().leaveWaitlist(user.id, id);
    refreshAll();
    return fromResult(result, "fav.removed");
  });
}

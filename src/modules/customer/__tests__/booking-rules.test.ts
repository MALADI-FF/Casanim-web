import { describe, expect, it } from "vitest";
import {
  addDays,
  addMinutesToTime,
  cancellationOutcome,
  computePriceBreakdown,
  confirmDeadline,
  isReviewEligible,
  isValidDate,
  isValidTime,
  slotInstant,
  strikeLevel,
  waitlistExpiry,
  weekdayOf,
} from "../domain/booking-rules";
import type { FeeConfig } from "../domain/types";

const NONE: FeeConfig = { mode: "none", value: 0, appliesTo: [] };

describe("price breakdown", () => {
  it("applies no fee when the model is none", () => {
    expect(computePriceBreakdown(300, "online_card", NONE)).toMatchObject({ casanimFee: 0, total: 300 });
  });
  it("applies a fixed fee only to the configured payment methods", () => {
    const fee: FeeConfig = { mode: "fixed", value: 5, appliesTo: ["online_card"] };
    expect(computePriceBreakdown(300, "online_card", fee).total).toBe(305);
    expect(computePriceBreakdown(300, "pay_at_facility", fee).total).toBe(300);
  });
  it("supports a percentage fee with rounding", () => {
    const fee: FeeConfig = { mode: "percentage", value: 3, appliesTo: ["online_card", "pay_at_facility"] };
    expect(computePriceBreakdown(333, "online_card", fee)).toMatchObject({ casanimFee: 9.99, total: 342.99 });
  });
});

describe("cancellation rules", () => {
  const base = {
    status: "confirmed" as const,
    paymentMethod: "online_card" as const,
    paymentStatus: "paid" as const,
    price: { pitchPrice: 300, casanimFee: 5, total: 305, currency: "MAD" as const },
  };
  const slotDate = "2030-06-15";
  const start = "20:00";
  const startInstant = slotInstant(slotDate, start);
  const hoursBefore = (h: number) => new Date(startInstant.getTime() - h * 3_600_000);

  it("refunds fully when an online booking is cancelled 12h or more ahead", () => {
    const o = cancellationOutcome({ ...base, date: slotDate, start }, hoursBefore(12));
    expect(o).toMatchObject({ allowed: true, refundKind: "full", refundAmount: 305 });
  });
  it("gives no refund under 12 hours", () => {
    const o = cancellationOutcome({ ...base, date: slotDate, start }, hoursBefore(11.9));
    expect(o).toMatchObject({ allowed: true, refundKind: "none", refundAmount: 0 });
  });
  it("never earns the partner a commission for pay-at-facility cancellations", () => {
    const o = cancellationOutcome(
      { ...base, paymentMethod: "pay_at_facility", paymentStatus: "due_at_facility", date: slotDate, start },
      hoursBefore(2),
    );
    expect(o).toMatchObject({ refundKind: "not_applicable", partnerCommission: false, refundAmount: 0 });
  });
  it("does not allow cancelling completed or past bookings", () => {
    expect(cancellationOutcome({ ...base, status: "completed", date: slotDate, start }, hoursBefore(48)).allowed).toBe(false);
    expect(cancellationOutcome({ ...base, date: slotDate, start }, new Date(startInstant.getTime() + 60_000)).allowed).toBe(false);
  });
});

describe("lifecycle helpers", () => {
  it("only completed bookings are review eligible (a confirmed booking without check-in never is)", () => {
    expect(isReviewEligible({ status: "completed", reviewId: null })).toBe(true);
    expect(isReviewEligible({ status: "confirmed", reviewId: null })).toBe(false);
    expect(isReviewEligible({ status: "no_show", reviewId: null })).toBe(false);
  });
  it("partner confirmation window is 30 minutes", () => {
    const created = new Date("2030-01-01T10:00:00Z");
    expect(confirmDeadline(created).getTime() - created.getTime()).toBe(30 * 60_000);
  });
  it("waitlist opportunities expire 15 minutes after the slot start", () => {
    expect(waitlistExpiry("2030-06-15", "20:00").getTime() - slotInstant("2030-06-15", "20:00").getTime()).toBe(15 * 60_000);
  });
  it("maps strikes to the UI level", () => {
    expect(strikeLevel({ activeStrikes: 0, bookingRestricted: false })).toBe("none");
    expect(strikeLevel({ activeStrikes: 1, bookingRestricted: false })).toBe("first");
    expect(strikeLevel({ activeStrikes: 2, bookingRestricted: false })).toBe("second");
    expect(strikeLevel({ activeStrikes: 3, bookingRestricted: true })).toBe("restricted");
  });
});

describe("date and time utilities", () => {
  it("adds days across month ends", () => {
    expect(addDays("2030-01-31", 1)).toBe("2030-02-01");
    expect(weekdayOf("2030-06-15")).toBe(6);
  });
  it("adds minutes and wraps at midnight", () => {
    expect(addMinutesToTime("19:00", 60)).toBe("20:00");
    expect(addMinutesToTime("23:00", 60)).toBe("00:00");
  });
  it("validates inputs", () => {
    expect(isValidDate("2030-02-30x")).toBe(false);
    expect(isValidDate("2030-02-10")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("19:30")).toBe(true);
  });
});

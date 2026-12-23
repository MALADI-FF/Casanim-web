"use client";

import {
  BOOKING_STATUS_TONE,
  PAYMENT_STATUS_TONE,
} from "../../domain/booking-rules";
import type { BookingStatus, PaymentStatus } from "../../domain/types";
import { useT } from "../../i18n/provider";

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useT();
  return (
    <span className={`cz-badge cz-badge--${BOOKING_STATUS_TONE[status]}`}>
      {t(`status.booking.${status}`)}
    </span>
  );
}

/** Payment status is always displayed separately from booking status. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { t } = useT();
  return (
    <span className={`cz-badge cz-badge--${PAYMENT_STATUS_TONE[status] ?? "neutral"}`}>
      {t(`status.payment.${status}`)}
    </span>
  );
}

import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { formatWeekday } from "@/lib/i18n/format";
import { neighbourhoodName } from "../../config/cities";
import type { Booking } from "../../domain/types";
import { BookingStatusBadge, PaymentStatusBadge } from "../ui/StatusBadge";

export function BookingRow({ booking: b, locale }: { booking: Booking; locale: Locale }) {
  return (
    <Link href={`/account/bookings/${b.reference}`} className="cz-booking-row">
      <div className="cz-datebox">
        <strong>{Number(b.date.slice(8))}</strong>
        <small>{formatWeekday(b.date, locale, "short")}</small>
      </div>
      <div style={{ minWidth: 0 }}>
        <p style={{ fontWeight: 700 }}>{b.pitchName}</p>
        <p className="cz-small cz-muted">
          {b.facilityName} · {neighbourhoodName(b.cityId, b.neighbourhoodId, locale)}
        </p>
        <p className="cz-small" dir="ltr" style={{ textAlign: "start" }}>
          {b.start} – {b.end === "00:00" ? "24:00" : b.end} · {b.reference}
        </p>
      </div>
      <div className="cz-stack cz-stack--sm" style={{ alignItems: "flex-end" }}>
        <BookingStatusBadge status={b.status} />
        <PaymentStatusBadge status={b.paymentStatus} />
      </div>
    </Link>
  );
}

"use client";

import { useState } from "react";
import { formatDate } from "@/lib/i18n/format";
import { requestModificationAction } from "../../actions/booking";
import type { DayAvailability } from "../../domain/types";
import { useT } from "../../i18n/provider";
import { ActionForm, SubmitButton } from "../ui/ActionForm";

/** Customer-initiated change request. The original booking stays untouched until it is accepted and confirmed. */
export function ChangeRequestForm({ reference, days }: { reference: string; days: DayAvailability[] }) {
  const { t, locale } = useT();
  const bookable = days
    .map((d) => ({ ...d, free: d.slots.filter((s) => s.status === "available") }))
    .filter((d) => d.free.length > 0);
  const [date, setDate] = useState(bookable[0]?.date ?? "");
  const times = bookable.find((d) => d.date === date)?.free ?? [];

  if (bookable.length === 0) return <p className="cz-muted">{t("booking.time.none")}</p>;

  return (
    <ActionForm action={requestModificationAction} className="cz-stack cz-stack--sm">
      <input type="hidden" name="reference" value={reference} />
      <div className="cz-form-grid">
        <label className="cz-field">
          <span className="cz-label">{t("bd.mod.pickDate")}</span>
          <select className="cz-select" name="date" value={date} onChange={(e) => setDate(e.target.value)} required>
            {bookable.map((d) => (
              <option key={d.date} value={d.date}>
                {formatDate(d.date, locale, "long")}
              </option>
            ))}
          </select>
        </label>
        <label className="cz-field">
          <span className="cz-label">{t("bd.mod.pickTime")}</span>
          <select className="cz-select" name="start" key={date} required>
            {times.map((s) => (
              <option key={s.start} value={s.start}>
                {s.start}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="cz-small cz-muted">{t("bd.mod.note")}</p>
      <SubmitButton className="cz-btn cz-btn--outline">{t("bd.mod.request")}</SubmitButton>
    </ActionForm>
  );
}

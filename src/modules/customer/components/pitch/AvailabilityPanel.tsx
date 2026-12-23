"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Bell, BookmarkPlus, CalendarCheck, Hourglass, LogIn } from "lucide-react";
import { formatDate, formatMoney, formatWeekday } from "@/lib/i18n/format";
import { createAlertAction, joinWaitlistAction, saveSlotFavouriteAction } from "../../actions/engagement";
import type { DayAvailability, Slot } from "../../domain/types";
import { useT } from "../../i18n/provider";
import { ActionForm, SubmitButton } from "../ui/ActionForm";

const FROM_OPTIONS = Array.from({ length: 15 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);
const TO_OPTIONS = [...Array.from({ length: 15 }, (_, i) => `${String(i + 9).padStart(2, "0")}:00`), "23:59"];

function slotLabel(time: string): string {
  return time === "23:59" ? "24:00" : time;
}

export interface AvailabilityPanelProps {
  pitchId: string;
  slug: string;
  pricePerHour: number;
  days: DayAvailability[];
  initialDate: string;
  initialStart: string | null;
  signedIn: boolean;
  /** Entries formatted as `YYYY-MM-DD|HH:mm` for waitlists the customer already joined. */
  waitlistKeys: string[];
}

export function AvailabilityPanel({
  pitchId,
  slug,
  pricePerHour,
  days,
  initialDate,
  initialStart,
  signedIn,
  waitlistKeys,
}: AvailabilityPanelProps) {
  const { t, locale } = useT();
  const [date, setDate] = useState(initialDate);
  const [start, setStart] = useState<string | null>(initialStart);

  const day = useMemo(() => days.find((d) => d.date === date) ?? days[0], [days, date]);
  const selected: Slot | undefined = day?.slots.find((s) => s.start === start);
  const freeCount = day?.slots.filter((s) => s.status === "available").length ?? 0;

  const bookHref = selected
    ? `/pitches/${slug}/book?date=${selected.date}&time=${selected.start}`
    : `/pitches/${slug}`;
  const loginHref = `/login?next=${encodeURIComponent(bookHref)}`;
  const onWaitlist = selected ? waitlistKeys.includes(`${selected.date}|${selected.start}`) : false;
  const alertFrom = selected?.start ?? "18:00";
  const alertTo = selected ? (selected.end === "00:00" ? "23:59" : selected.end) : "22:00";

  function pickDay(next: string) {
    setDate(next);
    setStart(null);
  }

  return (
    <section className="cz-card cz-card--raised cz-stack" aria-labelledby="availability-title">
      <div>
        <h2 className="cz-h3" id="availability-title">
          {t("pitch.availability")}
        </h2>
        <p className="cz-small cz-muted">{t("pitch.availability.sub")}</p>
      </div>

      <div className="cz-days" role="group" aria-label={t("pitch.availability")}>
        {days.map((d) => {
          const free = d.slots.some((s) => s.status === "available");
          return (
            <button
              key={d.date}
              type="button"
              className="cz-day"
              aria-pressed={d.date === day?.date}
              data-closed={d.closed}
              data-none={!free}
              onClick={() => pickDay(d.date)}
              aria-label={`${formatDate(d.date, locale, "long")}${d.closed ? ` — ${t("pitch.closed")}` : ""}`}
            >
              <small>{formatWeekday(d.date, locale, "short")}</small>
              <strong>{Number(d.date.slice(8))}</strong>
              <span className="cz-day__dot" aria-hidden />
            </button>
          );
        })}
      </div>

      {day?.closed ? (
        <p className="cz-notice cz-notice--info">{t("pitch.slot.closedDay")}</p>
      ) : day && day.slots.length > 0 ? (
        <>
          <div className="cz-slots" role="group" aria-label={formatDate(day.date, locale, "long")}>
            {day.slots.map((s) => {
              const disabled = s.status === "past" || s.status === "unavailable";
              return (
                <button
                  key={s.start}
                  type="button"
                  className="cz-slot"
                  data-status={s.status}
                  aria-pressed={s.start === start}
                  disabled={disabled}
                  onClick={() => setStart(s.start === start ? null : s.start)}
                  aria-label={`${s.start} – ${slotLabel(s.end)}, ${t(`pitch.slot.${s.status}`)}`}
                >
                  {s.start}
                  <small>{t(`pitch.slot.${s.status}`)}</small>
                </button>
              );
            })}
          </div>
          {freeCount === 0 && <p className="cz-small cz-muted">{t("pitch.panel.noneFree")}</p>}
        </>
      ) : (
        <p className="cz-muted">{t("pitch.slot.none")}</p>
      )}

      <div className="cz-legend" aria-label={t("pitch.legend")}>
        <span>
          <i /> {t("pitch.slot.available")}
        </span>
        <span>
          <i data-k="full" /> {t("pitch.slot.full")}
        </span>
        <span>
          <i data-k="past" /> {t("pitch.slot.unavailable")}
        </span>
      </div>

      <div className="cz-stack" aria-live="polite">
        {!selected && <p className="cz-muted">{t("pitch.slot.pick")}</p>}

        {selected?.status === "available" && (
          <>
            <div className="cz-row cz-row--between">
              <div>
                <p style={{ fontWeight: 700 }}>
                  {t("pitch.slot.selected", {
                    date: formatDate(selected.date, locale, "long"),
                    time: `${selected.start} – ${slotLabel(selected.end)}`,
                  })}
                </p>
                <p className="cz-small cz-muted">{t("pitch.book.price", { price: formatMoney(selected.price || pricePerHour, locale) })}</p>
              </div>
            </div>
            <Link href={bookHref} className="cz-btn cz-btn--lg cz-btn--block">
              <CalendarCheck size={18} aria-hidden /> {t("pitch.book")}
            </Link>
            {!signedIn && (
              <p className="cz-notice cz-notice--info">
                <LogIn size={18} aria-hidden /> {t("pitch.panel.signIn")}
              </p>
            )}
          </>
        )}

        {selected?.status === "full" && (
          <>
            <p className="cz-notice cz-notice--warning">
              <Hourglass size={18} aria-hidden /> {t("pitch.slot.full.hint")}
            </p>
            {signedIn ? (
              onWaitlist ? (
                <p className="cz-notice cz-notice--success" role="status">
                  {t("pitch.panel.onWaitlist")}
                </p>
              ) : (
                <ActionForm action={joinWaitlistAction}>
                  <input type="hidden" name="pitchId" value={pitchId} />
                  <input type="hidden" name="date" value={selected.date} />
                  <input type="hidden" name="start" value={selected.start} />
                  <SubmitButton className="cz-btn cz-btn--block">
                    <Hourglass size={18} aria-hidden /> {t("pitch.waitlist.join")}
                  </SubmitButton>
                </ActionForm>
              )
            ) : (
              <Link href={loginHref} className="cz-btn cz-btn--outline cz-btn--block">
                <LogIn size={18} aria-hidden /> {t("action.signInToContinue")}
              </Link>
            )}
            <p className="cz-small cz-muted">{t("pitch.waitlist.note")}</p>
          </>
        )}

        {selected && selected.status !== "past" && selected.status !== "unavailable" && (
          <div className="cz-stack cz-stack--sm">
            {signedIn ? (
              <ActionForm action={saveSlotFavouriteAction} className="cz-stack cz-stack--sm">
                <input type="hidden" name="pitchId" value={pitchId} />
                <input type="hidden" name="date" value={selected.date} />
                <input type="hidden" name="start" value={selected.start} />
                <SubmitButton className="cz-btn cz-btn--ghost cz-btn--sm">
                  <BookmarkPlus size={16} aria-hidden /> {t("pitch.fav.slot")}
                </SubmitButton>
              </ActionForm>
            ) : (
              <p className="cz-small cz-muted">{t("pitch.fav.signIn")}</p>
            )}
            <p className="cz-small cz-muted">{t("pitch.fav.note")}</p>
          </div>
        )}
      </div>

      <details className="cz-details">
        <summary>
          <Bell size={16} aria-hidden /> {t("pitch.alert.create")}
        </summary>
        {signedIn ? (
          <ActionForm action={createAlertAction} className="cz-stack cz-stack--sm" key={`${date}-${start ?? "any"}`}>
            <p className="cz-small cz-muted">
              {t("pitch.alert.hint", { time: alertFrom, date: formatDate(day?.date ?? date, locale, "long") })}
            </p>
            <input type="hidden" name="pitchId" value={pitchId} />
            <input type="hidden" name="date" value={day?.date ?? date} />
            <div className="cz-form-grid">
              <label className="cz-field">
                <span className="cz-label">{t("pitch.alert.from")}</span>
                <select className="cz-select" name="from" defaultValue={FROM_OPTIONS.includes(alertFrom) ? alertFrom : "18:00"}>
                  {FROM_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cz-field">
                <span className="cz-label">{t("pitch.alert.to")}</span>
                <select className="cz-select" name="to" defaultValue={TO_OPTIONS.includes(alertTo) ? alertTo : "22:00"}>
                  {TO_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {slotLabel(o)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <SubmitButton className="cz-btn cz-btn--outline cz-btn--block">
              <Bell size={16} aria-hidden /> {t("pitch.alert.create")}
            </SubmitButton>
            <Link href="/account/favourites?tab=alerts" className="cz-link cz-small">
              {t("pitch.alert.manage")}
            </Link>
          </ActionForm>
        ) : (
          <div className="cz-stack cz-stack--sm">
            <p className="cz-small cz-muted">{t("pitch.fav.signIn")}</p>
            <Link href={`/login?next=${encodeURIComponent(`/pitches/${slug}`)}`} className="cz-btn cz-btn--outline cz-btn--sm">
              {t("action.signInToContinue")}
            </Link>
          </div>
        )}
      </details>

      <div className="cz-stickybar" data-active={selected?.status === "available"}>
        {selected?.status === "available" && (
          <>
            <div>
              <p style={{ fontWeight: 700 }}>
                {formatDate(selected.date, locale, "short")} · {selected.start}
              </p>
              <p className="cz-small cz-muted">{formatMoney(selected.price || pricePerHour, locale)}</p>
            </div>
            <Link href={bookHref} className="cz-btn">
              {t("pitch.book")}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}

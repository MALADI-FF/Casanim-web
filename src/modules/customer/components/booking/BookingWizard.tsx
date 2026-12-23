"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CreditCard, MapPin, Store } from "lucide-react";
import { formatDate, formatMoney, formatWeekday } from "@/lib/i18n/format";
import { createBookingAction } from "../../actions/booking";
import { computePriceBreakdown } from "../../domain/booking-rules";
import type { DayAvailability, FeeConfig, PaymentMethod, PitchImage as PitchImageData } from "../../domain/types";
import { useT } from "../../i18n/provider";
import { PhoneVerification } from "../account/PhoneVerification";
import { ActionForm, SubmitButton } from "../ui/ActionForm";
import { PitchImage } from "../ui/PitchImage";

type StepId = "datetime" | "payment" | "phone" | "review";

export interface BookingWizardProps {
  pitch: {
    id: string;
    slug: string;
    name: string;
    facilityName: string;
    address: string;
    neighbourhood: string;
    image: PitchImageData | undefined;
    pricePerHour: number;
  };
  days: DayAvailability[];
  initialDate: string;
  initialStart: string | null;
  fee: FeeConfig;
  user: { phone: string | null; phoneVerified: boolean };
  demoHint: boolean;
}

function endLabel(end: string) {
  return end === "00:00" ? "24:00" : end;
}

export function BookingWizard({ pitch, days, initialDate, initialStart, fee, user, demoHint }: BookingWizardProps) {
  const { t, locale } = useT();
  const [needsPhone] = useState(!user.phoneVerified);
  const steps: StepId[] = useMemo(
    () => (needsPhone ? ["datetime", "payment", "phone", "review"] : ["datetime", "payment", "review"]),
    [needsPhone],
  );
  const [stepIndex, setStepIndex] = useState(initialStart ? 1 : 0);
  const [date, setDate] = useState(initialDate);
  const [start, setStart] = useState<string | null>(initialStart);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [phoneOk, setPhoneOk] = useState(user.phoneVerified);
  const [accepted, setAccepted] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  const step = steps[stepIndex] ?? "datetime";
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [stepIndex]);

  const day = days.find((d) => d.date === date);
  const slot = day?.slots.find((s) => s.start === start && s.status === "available");
  const unitPrice = slot?.price || pitch.pricePerHour;
  const breakdown = computePriceBreakdown(unitPrice, method ?? "pay_at_facility", fee);

  const canNext =
    (step === "datetime" && Boolean(slot)) ||
    (step === "payment" && method !== null) ||
    (step === "phone" && phoneOk);

  const stepLabel: Record<StepId, string> = {
    datetime: t("booking.step.datetime"),
    payment: t("booking.step.payment"),
    phone: t("booking.step.phone"),
    review: t("booking.step.review"),
  };

  return (
    <div className="cz-booking-layout">
      <div className="cz-stack cz-stack--lg">
        <ol className="cz-stepper" aria-label={t("booking.title")}>
          <li data-state="done">
            <span className="cz-stepper__n">
              <Check size={14} aria-hidden />
            </span>
            {t("booking.step.pitch")}
          </li>
          {steps.map((s, i) => (
            <li
              key={s}
              data-state={i < stepIndex ? "done" : i === stepIndex ? "current" : "todo"}
              aria-current={i === stepIndex ? "step" : undefined}
            >
              <span className="cz-stepper__n">{i < stepIndex ? <Check size={14} aria-hidden /> : i + 2}</span>
              {stepLabel[s]}
            </li>
          ))}
        </ol>

        <section className="cz-card cz-card--raised cz-stack">
          <p className="cz-small cz-muted">{t("booking.stepOf", { n: stepIndex + 2, total: steps.length + 1 })}</p>
          <h2 className="cz-h2" tabIndex={-1} ref={headingRef} style={{ outline: "none" }}>
            {step === "datetime" && t("booking.date.title")}
            {step === "payment" && t("booking.payment.title")}
            {step === "phone" && t("booking.phone.title")}
            {step === "review" && t("booking.review.title")}
          </h2>

          {step === "datetime" && (
            <div className="cz-stack">
              <div className="cz-days" role="group" aria-label={t("booking.date.title")}>
                {days.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    className="cz-day"
                    aria-pressed={d.date === date}
                    data-closed={d.closed}
                    data-none={!d.slots.some((s) => s.status === "available")}
                    onClick={() => {
                      setDate(d.date);
                      setStart(null);
                    }}
                    aria-label={formatDate(d.date, locale, "long")}
                  >
                    <small>{formatWeekday(d.date, locale, "short")}</small>
                    <strong>{Number(d.date.slice(8))}</strong>
                    <span className="cz-day__dot" aria-hidden />
                  </button>
                ))}
              </div>
              <h3 className="cz-h3">{t("booking.time.title")}</h3>
              {day && !day.closed && day.slots.some((s) => s.status === "available") ? (
                <div className="cz-slots" role="group" aria-label={t("booking.time.title")}>
                  {day.slots.map((s) => (
                    <button
                      key={s.start}
                      type="button"
                      className="cz-slot"
                      data-status={s.status}
                      aria-pressed={s.start === start}
                      disabled={s.status !== "available"}
                      onClick={() => setStart(s.start)}
                      aria-label={`${s.start} – ${endLabel(s.end)}, ${t(`pitch.slot.${s.status}`)}`}
                    >
                      {s.start}
                      <small>{t(`pitch.slot.${s.status}`)}</small>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="cz-notice cz-notice--info">{day?.closed ? t("pitch.slot.closedDay") : t("booking.time.none")}</p>
              )}
              <p className="cz-small cz-muted">
                {t("booking.duration")} · {t("pitch.rules.duration")}
              </p>
            </div>
          )}

          {step === "payment" && (
            <fieldset className="cz-stack" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="cz-sr-only">{t("booking.payment.title")}</legend>
              <label className="cz-option">
                <input
                  type="radio"
                  name="method"
                  value="online_card"
                  checked={method === "online_card"}
                  onChange={() => setMethod("online_card")}
                />
                <span>
                  <strong>
                    <CreditCard size={18} aria-hidden style={{ verticalAlign: "-3px" }} /> {t("booking.payment.online.title")}
                  </strong>
                  <span className="cz-small cz-muted">{t("booking.payment.online.body")}</span>
                </span>
              </label>
              <label className="cz-option">
                <input
                  type="radio"
                  name="method"
                  value="pay_at_facility"
                  checked={method === "pay_at_facility"}
                  onChange={() => setMethod("pay_at_facility")}
                />
                <span>
                  <strong>
                    <Store size={18} aria-hidden style={{ verticalAlign: "-3px" }} /> {t("booking.payment.facility.title")}
                  </strong>
                  <span className="cz-small cz-muted">{t("booking.payment.facility.body")}</span>
                </span>
              </label>
            </fieldset>
          )}

          {step === "phone" && (
            <div className="cz-stack">
              <p className="cz-muted">{t("booking.phone.why")}</p>
              <PhoneVerification
                phone={user.phone}
                verified={user.phoneVerified}
                demoHint={demoHint}
                onVerified={() => setPhoneOk(true)}
              />
            </div>
          )}

          {step === "review" && slot && method && (
            <div className="cz-stack">
              <dl className="cz-facts">
                <div className="cz-fact">
                  <dt>{t("booking.date")}</dt>
                  <dd>{formatDate(slot.date, locale, "long")}</dd>
                </div>
                <div className="cz-fact">
                  <dt>{t("booking.time")}</dt>
                  <dd dir="ltr">
                    {slot.start} – {endLabel(slot.end)}
                  </dd>
                </div>
                <div className="cz-fact">
                  <dt>{t("booking.paymentMethod")}</dt>
                  <dd>{t(`payment.method.${method}`)}</dd>
                </div>
              </dl>

              <div>
                <h3 className="cz-h3">{t("booking.review.policy")}</h3>
                <ul className="cz-policy-list" style={{ marginBlockStart: 8 }}>
                  <li>{t("policy.online12")}</li>
                  <li>{t("policy.onlineLate")}</li>
                  <li>{t("policy.noShow")}</li>
                  <li>{t("policy.facility")}</li>
                  <li>{t("policy.payAtFacility")}</li>
                  <li>{t("policy.repeat")}</li>
                </ul>
                <Link href="/legal/cancellation" className="cz-link cz-small" target="_blank">
                  {t("pitch.cancellation.link")}
                </Link>
              </div>

              <ActionForm action={createBookingAction}>
                <input type="hidden" name="pitchId" value={pitch.id} />
                <input type="hidden" name="date" value={slot.date} />
                <input type="hidden" name="start" value={slot.start} />
                <input type="hidden" name="paymentMethod" value={method} />
                <label className="cz-check">
                  <input
                    type="checkbox"
                    name="accept"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    required
                  />
                  <span>{t("booking.review.accept")}</span>
                </label>
                <p className="cz-small cz-muted">{t("booking.review.protected")}</p>
                <SubmitButton
                  className="cz-btn cz-btn--lg cz-btn--block"
                  pendingLabel={t("booking.review.confirming")}
                  disabled={!accepted}
                >
                  {t("booking.review.confirm")}
                </SubmitButton>
              </ActionForm>
            </div>
          )}

          <div className="cz-row cz-row--between" style={{ gap: 12 }}>
            {stepIndex > 0 ? (
              <button type="button" className="cz-btn cz-btn--ghost" onClick={() => setStepIndex(stepIndex - 1)}>
                <ArrowLeft size={18} aria-hidden className="cz-flip" /> {t("action.back")}
              </button>
            ) : (
              <Link href={`/pitches/${pitch.slug}`} className="cz-btn cz-btn--ghost">
                <ArrowLeft size={18} aria-hidden className="cz-flip" /> {t("booking.pitch.change")}
              </Link>
            )}
            {step !== "review" && (
              <button type="button" className="cz-btn" disabled={!canNext} onClick={() => setStepIndex(stepIndex + 1)}>
                {t("action.next")} <ArrowRight size={18} aria-hidden className="cz-flip" />
              </button>
            )}
          </div>
        </section>
      </div>

      <aside className="cz-card cz-card--raised cz-summary cz-stack" aria-label={t("booking.price.title")}>
        <div style={{ aspectRatio: "3 / 2", borderRadius: 12, overflow: "hidden", background: "var(--cz-cream-2)" }}>
          <PitchImage image={pitch.image} sizes="360px" />
        </div>
        <div>
          <p className="cz-small cz-muted">{t("booking.pitch.selected")}</p>
          <h3 className="cz-h3">{pitch.name}</h3>
          <p>{pitch.facilityName}</p>
          <p className="cz-pitch__meta">
            <MapPin size={15} aria-hidden /> {pitch.neighbourhood}
          </p>
        </div>
        <dl>
          <div>
            <dt>{t("booking.date")}</dt>
            <dd>{slot ? formatDate(slot.date, locale, "short") : "—"}</dd>
          </div>
          <div>
            <dt>{t("booking.time")}</dt>
            <dd dir="ltr">{slot ? `${slot.start} – ${endLabel(slot.end)}` : "—"}</dd>
          </div>
          <div>
            <dt>{t("booking.price.pitch")}</dt>
            <dd>{formatMoney(breakdown.pitchPrice, locale)}</dd>
          </div>
          {method && (
            <>
              <div>
                <dt>{t("booking.price.fee")}</dt>
                <dd>{breakdown.casanimFee > 0 ? formatMoney(breakdown.casanimFee, locale) : t("booking.price.noFee")}</dd>
              </div>
              <div className="cz-total">
                <dt>{t("booking.price.total")}</dt>
                <dd>{formatMoney(breakdown.total, locale)}</dd>
              </div>
              <div>
                <dt>{method === "online_card" ? t("booking.price.dueNow") : t("booking.price.dueAtFacility")}</dt>
                <dd>{formatMoney(breakdown.total, locale)}</dd>
              </div>
            </>
          )}
        </dl>
      </aside>
    </div>
  );
}

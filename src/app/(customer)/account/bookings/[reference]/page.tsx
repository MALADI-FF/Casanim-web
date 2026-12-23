import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, Clock, ExternalLink, LifeBuoy, Maximize2, Star, X } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { formatClock, formatDate, formatMoney } from "@/lib/i18n/format";
import { mapsUrl } from "@/lib/geo";
import { openAppealAction, cancelBookingAction, respondModificationAction } from "@/modules/customer/actions/booking";
import { ChangeRequestForm } from "@/modules/customer/components/booking/ChangeRequestForm";
import { ConfirmCountdown } from "@/modules/customer/components/booking/ConfirmCountdown";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { ResultError } from "@/modules/customer/components/ui/states";
import { BookingStatusBadge, PaymentStatusBadge } from "@/modules/customer/components/ui/StatusBadge";
import { neighbourhoodName } from "@/modules/customer/config/cities";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { canRequestChange, cancellationOutcome, isReviewEligible, todayInCasablanca } from "@/modules/customer/domain/booking-rules";
import { getT } from "@/modules/customer/i18n/server";
import { bookingQrSvg } from "@/modules/customer/lib/qr";

export const metadata: Metadata = { title: "Booking" };

type Search = Promise<{ new?: string; sim?: string; ticket?: string }>;

export default async function BookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Search;
}) {
  const { reference } = await params;
  const sp = await searchParams;
  const user = await requireCustomer(`/account/bookings/${reference}`);
  const { t, locale } = await getT();
  const repo = getRepository();

  const res = await safeCall(() => repo.getBooking(user.id, reference));
  if (!res.ok) return <ResultError error={res.error} />;
  const b = res.data;
  if (!b) notFound();

  const hood = neighbourhoodName(b.cityId, b.neighbourhoodId, locale);
  const ticketActive = b.status === "confirmed" || b.status === "in_progress";
  const qr = await bookingQrSvg(b.code);
  const outcome = cancellationOutcome(b);
  const modification = b.modification;
  const facilityProposal = modification?.proposedBy === "facility" && modification.status === "pending" ? modification : null;
  const customerRequest = modification?.proposedBy === "customer" && modification.status === "pending" ? modification : null;
  const changeAllowed = canRequestChange(b);
  const availability = changeAllowed
    ? await safeCall(() => repo.getAvailability(b.pitchId, todayInCasablanca(), 14))
    : null;
  const isNew = sp.new === "1";
  const timeRange = `${b.start} – ${b.end === "00:00" ? "24:00" : b.end}`;
  const canAppeal = !b.appeal && b.status !== "pending_confirmation";

  return (
    <>
      {sp.ticket === "1" && (
        <div className="cz-modal" role="dialog" aria-modal="true" aria-label={t("booking.ticket.title")}>
          <div className="cz-qr" role="img" aria-label={t("booking.ticket.alt", { ref: b.reference })} data-inactive={!ticketActive} dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="cz-small cz-muted">{t("booking.ticket.code")}</p>
          <p className="cz-code">{b.code}</p>
          <p>
            {b.pitchName} · {formatDate(b.date, locale, "long")} · <span dir="ltr">{timeRange}</span>
          </p>
          <Link className="cz-btn" href={`/account/bookings/${b.reference}`}>
            <X size={18} aria-hidden /> {t("action.close")}
          </Link>
        </div>
      )}

      <div>
        <Link href="/account/bookings" className="cz-link cz-small">
          <ArrowLeft size={14} aria-hidden className="cz-flip" style={{ verticalAlign: "-2px" }} /> {t("bd.back")}
        </Link>
      </div>

      {isNew && (
        <section className="cz-card cz-card--raised cz-hero-confirm">
          <span className="cz-hero-confirm__icon" data-tone={b.status === "confirmed" ? "success" : "warning"}>
            {b.status === "confirmed" ? <Check size={32} aria-hidden /> : <Clock size={32} aria-hidden />}
          </span>
          <h1 className="cz-h1">{b.status === "confirmed" ? t("booking.confirmed.title") : t("booking.requested.title")}</h1>
          {b.status === "pending_confirmation" && b.confirmBy && (
            <p className="cz-muted" style={{ maxWidth: 560, marginInline: "auto" }}>
              {t("booking.requested.body", { time: formatClock(b.confirmBy, locale) })}
            </p>
          )}
          {sp.sim === "1" && (
            <p className="cz-notice cz-notice--warning" style={{ maxWidth: 560, marginInline: "auto", marginBlockStart: 12 }}>
              {t("demo.simulatedPayment")}
            </p>
          )}
        </section>
      )}

      <header className="cz-stack cz-stack--sm">
        {!isNew && <h1 className="cz-h1">{b.pitchName}</h1>}
        <p className="cz-lead">
          {t("booking.ref")}: <strong dir="ltr">{b.reference}</strong>
        </p>
        <div className="cz-row" style={{ gap: 8, flexWrap: "wrap" }}>
          <BookingStatusBadge status={b.status} />
          <PaymentStatusBadge status={b.paymentStatus} />
        </div>
        <p className="cz-muted">
          {t(`bd.status.hint.${b.status}`)}
          {b.cancelledBy && b.status === "cancelled" ? ` ${t(`bd.cancelledBy.${b.cancelledBy}`)}.` : ""}
        </p>
        {b.status === "pending_confirmation" && b.confirmBy && <ConfirmCountdown confirmBy={b.confirmBy} />}
        {b.publicNote && (
          <p className="cz-notice cz-notice--info">
            <strong>{t("booking.publicNote")}:</strong> {b.publicNote}
          </p>
        )}
      </header>

      {facilityProposal && (
        <section className="cz-card cz-card--accent cz-stack" aria-labelledby="proposal-title">
          <h2 className="cz-h3" id="proposal-title">
            {t("bd.mod.proposal.title")}
          </h2>
          <p>
            {t("bd.mod.proposal.body", {
              date: formatDate(facilityProposal.newDate, locale, "long"),
              time: facilityProposal.newStart,
            })}
          </p>
          <div className="cz-row" style={{ gap: 10, flexWrap: "wrap" }}>
            <ActionForm action={respondModificationAction} className="cz-favform">
              <input type="hidden" name="reference" value={b.reference} />
              <input type="hidden" name="decision" value="accept" />
              <SubmitButton className="cz-btn">{t("bd.mod.accept")}</SubmitButton>
            </ActionForm>
            <ActionForm action={respondModificationAction} className="cz-favform">
              <input type="hidden" name="reference" value={b.reference} />
              <input type="hidden" name="decision" value="decline" />
              <SubmitButton className="cz-btn cz-btn--outline">{t("bd.mod.decline")}</SubmitButton>
            </ActionForm>
          </div>
        </section>
      )}

      <section className="cz-card cz-ticket" aria-labelledby="ticket-title" data-inactive={!ticketActive}>
        <div className="cz-qr" role="img" aria-label={t("booking.ticket.alt", { ref: b.reference })} data-inactive={!ticketActive} dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="cz-stack cz-stack--sm">
          <h2 className="cz-h3" id="ticket-title">
            {t("booking.ticket.title")}
          </h2>
          <p className="cz-small cz-muted">{t("booking.ticket.code")}</p>
          <p className="cz-code">{b.code}</p>
          <p className="cz-small cz-muted">
            {ticketActive
              ? t("booking.ticket.hint")
              : b.status === "pending_confirmation"
                ? t("booking.ticket.pending")
                : t("booking.ticket.inactive")}
          </p>
          {ticketActive && (
            <Link className="cz-btn cz-btn--outline cz-btn--sm" href={`/account/bookings/${b.reference}?ticket=1`} scroll={false}>
              <Maximize2 size={16} aria-hidden /> {t("booking.ticket.fullscreen")}
            </Link>
          )}
        </div>
      </section>

      <section className="cz-card cz-summary cz-stack" aria-labelledby="details-title">
        <h2 className="cz-h3" id="details-title">
          {t("bd.details")}
        </h2>
        <dl>
          <div>
            <dt>{t("booking.facility")}</dt>
            <dd>{b.facilityName}</dd>
          </div>
          <div>
            <dt>{t("booking.pitch")}</dt>
            <dd>
              <Link href={`/pitches/${b.pitchSlug}`} className="cz-link">
                {b.pitchName}
              </Link>
            </dd>
          </div>
          <div>
            <dt>{t("booking.location")}</dt>
            <dd>
              {hood} · {b.address}
            </dd>
          </div>
          <div>
            <dt>{t("booking.date")}</dt>
            <dd>{formatDate(b.date, locale, "long")}</dd>
          </div>
          <div>
            <dt>{t("booking.time")}</dt>
            <dd dir="ltr">{timeRange}</dd>
          </div>
        </dl>
        <a
          className="cz-btn cz-btn--ghost cz-btn--sm"
          href={mapsUrl({ latitude: b.latitude, longitude: b.longitude })}
          target="_blank"
          rel="noopener noreferrer"
          style={{ alignSelf: "flex-start" }}
        >
          <ExternalLink size={16} aria-hidden /> {t("bd.directions")}
        </a>
      </section>

      <section className="cz-card cz-summary cz-stack" aria-labelledby="payment-title">
        <h2 className="cz-h3" id="payment-title">
          {t("bd.payment")}
        </h2>
        <dl>
          <div>
            <dt>{t("booking.paymentMethod")}</dt>
            <dd>{t(`payment.method.${b.paymentMethod}`)}</dd>
          </div>
          <div>
            <dt>{t("booking.paymentStatus")}</dt>
            <dd>
              <PaymentStatusBadge status={b.paymentStatus} />
            </dd>
          </div>
          <div>
            <dt>{t("booking.price.pitch")}</dt>
            <dd>{formatMoney(b.price.pitchPrice, locale)}</dd>
          </div>
          <div>
            <dt>{t("booking.price.fee")}</dt>
            <dd>{b.price.casanimFee > 0 ? formatMoney(b.price.casanimFee, locale) : t("booking.price.noFee")}</dd>
          </div>
          <div className="cz-total">
            <dt>{t("booking.price.total")}</dt>
            <dd>{formatMoney(b.price.total, locale)}</dd>
          </div>
          {b.refundAmount !== null && b.refundAmount > 0 && (
            <div>
              <dt>{t("bd.refund.amount")}</dt>
              <dd>{formatMoney(b.refundAmount, locale)}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="cz-card cz-stack" aria-labelledby="policy-title">
        <h2 className="cz-h3" id="policy-title">
          {t("policy.title")}
        </h2>
        <ul className="cz-policy-list">
          <li>{t("policy.online12")}</li>
          <li>{t("policy.onlineLate")}</li>
          <li>{t("policy.noShow")}</li>
          <li>{t("policy.facility")}</li>
          <li>{t("policy.payAtFacility")}</li>
        </ul>

        {outcome.allowed && (
          <details className="cz-details">
            <summary>{t("bd.cancel.title")}</summary>
            <div className="cz-stack">
              <p className="cz-notice cz-notice--warning">
                {outcome.refundKind === "full"
                  ? t("bd.cancel.refund.full", { amount: formatMoney(outcome.refundAmount, locale) })
                  : outcome.refundKind === "none"
                    ? t("bd.cancel.refund.none")
                    : t("bd.cancel.refund.na")}
              </p>
              {outcome.refundKind !== "none" && outcome.hoursBeforeStart < 12 && (
                <p className="cz-small cz-muted">{t("bd.cancel.late.warn")}</p>
              )}
              <ActionForm action={cancelBookingAction}>
                <input type="hidden" name="reference" value={b.reference} />
                <SubmitButton className="cz-btn cz-btn--danger">{t("bd.cancel.confirm")}</SubmitButton>
              </ActionForm>
            </div>
          </details>
        )}
      </section>

      {(changeAllowed || customerRequest) && (
        <section className="cz-card cz-stack" aria-labelledby="mod-title">
          <h2 className="cz-h3" id="mod-title">
            {t("bd.mod.title")}
          </h2>
          {customerRequest ? (
            <p className="cz-notice cz-notice--info">
              {t("bd.mod.pending", {
                date: formatDate(customerRequest.newDate, locale, "long"),
                time: customerRequest.newStart,
              })}
            </p>
          ) : availability?.ok ? (
            <ChangeRequestForm reference={b.reference} days={availability.data} />
          ) : availability ? (
            <ResultError error={availability.error} />
          ) : null}
        </section>
      )}

      {b.appeal ? (
        <section className="cz-card cz-stack" aria-labelledby="appeal-title">
          <h2 className="cz-h3" id="appeal-title">
            {t("bd.appeal.title")}
          </h2>
          <p>
            <strong>{t("bd.appeal.status")}:</strong> {t(`appeal.${b.appeal.status}`)}
          </p>
          <p className="cz-muted">{b.appeal.message}</p>
          {b.appeal.publicOutcome && <p className="cz-notice cz-notice--info">{b.appeal.publicOutcome}</p>}
        </section>
      ) : (
        canAppeal && (
          <section className="cz-card cz-stack" aria-labelledby="appeal-title">
            <h2 className="cz-h3" id="appeal-title">
              {t("bd.appeal.title")}
            </h2>
            <p className="cz-muted">{t("bd.appeal.body")}</p>
            <ActionForm action={openAppealAction}>
              <input type="hidden" name="reference" value={b.reference} />
              <label className="cz-field">
                <span className="cz-sr-only">{t("bd.appeal.title")}</span>
                <textarea
                  className="cz-textarea"
                  name="message"
                  rows={4}
                  minLength={10}
                  maxLength={1500}
                  required
                  placeholder={t("bd.appeal.placeholder")}
                />
              </label>
              <SubmitButton className="cz-btn cz-btn--outline">{t("bd.appeal.submit")}</SubmitButton>
            </ActionForm>
          </section>
        )
      )}

      <div className="cz-row" style={{ gap: 10, flexWrap: "wrap" }}>
        {isReviewEligible(b) && !b.reviewId && (
          <Link className="cz-btn" href={`/account/reviews?booking=${b.reference}`}>
            <Star size={16} aria-hidden /> {t("bd.review.cta")}
          </Link>
        )}
        <Link className="cz-btn cz-btn--ghost" href={`/support?booking=${b.reference}`}>
          <LifeBuoy size={16} aria-hidden /> {t("bd.help")}
        </Link>
        {isNew && (
          <Link className="cz-btn cz-btn--ghost" href="/pitches">
            {t("booking.findMore")}
          </Link>
        )}
      </div>
    </>
  );
}

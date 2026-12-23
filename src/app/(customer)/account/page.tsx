import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, QrCode } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { formatDate } from "@/lib/i18n/format";
import { BookingRow } from "@/modules/customer/components/account/BookingRow";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { isActiveBooking, isReviewEligible, slotInstant } from "@/modules/customer/domain/booking-rules";
import type { MessageKey } from "@/modules/customer/i18n";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "My account" };

export default async function AccountOverviewPage() {
  const user = await requireCustomer("/account");
  const { t, locale } = await getT();
  const repo = getRepository();
  const [bookingsRes, notifRes, favRes, relRes] = await Promise.all([
    safeCall(() => repo.listBookings(user.id)),
    safeCall(() => repo.listNotifications(user.id, 50)),
    safeCall(() => repo.listFavourites(user.id)),
    safeCall(() => repo.getReliability(user.id)),
  ]);

  if (!bookingsRes.ok) return <ResultError error={bookingsRes.error} />;

  const bookings = bookingsRes.data;
  const now = Date.now();
  const upcoming = bookings
    .filter((b) => isActiveBooking(b.status) && slotInstant(b.date, b.end === "00:00" ? "23:59" : b.end).getTime() >= now)
    .sort((a, b) => slotInstant(a.date, a.start).getTime() - slotInstant(b.date, b.start).getTime());
  const next = upcoming[0];
  const unread = notifRes.ok ? notifRes.data.filter((n) => !n.readAt).length : 0;

  // "Needs your attention" is built only from data we actually have.
  const actions: { key: MessageKey; href: string }[] = [];
  const proposal = bookings.find((b) => b.modification?.proposedBy === "facility" && b.modification.status === "pending");
  if (proposal) actions.push({ key: "overview.action.proposal", href: `/account/bookings/${proposal.reference}` });
  if (relRes.ok) {
    if (relRes.data.incidents.some((i) => i.reasonRequested && !i.customerReason))
      actions.push({ key: "overview.action.reason", href: "/account/penalties" });
    if (relRes.data.debts.some((d) => d.status === "unpaid"))
      actions.push({ key: "overview.action.debt", href: "/account/penalties" });
  }
  const toReview = bookings.find((b) => isReviewEligible(b) && !b.reviewId);
  if (toReview) actions.push({ key: "overview.action.review", href: `/account/reviews?booking=${toReview.reference}` });
  if (!user.phoneVerified) actions.push({ key: "overview.action.phone", href: "/account/profile" });
  const pending = bookings.find((b) => b.status === "pending_confirmation");
  if (pending) actions.push({ key: "overview.action.pending", href: `/account/bookings/${pending.reference}` });

  return (
    <>
      <header className="cz-stack cz-stack--sm">
        <h1 className="cz-h1">{t("overview.hello", { name: user.fullName.split(" ")[0] || user.fullName })}</h1>
        <p className="cz-lead">{t("overview.sub")}</p>
      </header>

      <section className="cz-stats" aria-label={t("account.title")}>
        <div className="cz-stat">
          <strong>{upcoming.length}</strong>
          <span>{t("overview.stat.upcoming")}</span>
        </div>
        <div className="cz-stat">
          <strong>{notifRes.ok ? unread : "—"}</strong>
          <span>{t("overview.stat.unread")}</span>
        </div>
        <div className="cz-stat">
          <strong>{favRes.ok ? favRes.data.length : "—"}</strong>
          <span>{t("overview.stat.favourites")}</span>
        </div>
      </section>

      <section className="cz-card cz-card--raised cz-stack" aria-labelledby="next-title">
        <h2 className="cz-h3" id="next-title">
          {t("overview.next")}
        </h2>
        {next ? (
          <>
            <BookingRow booking={next} locale={locale} />
            <p className="cz-muted">{formatDate(next.date, locale, "long")}</p>
            {(next.status === "confirmed" || next.status === "in_progress") && (
              <Link className="cz-btn" href={`/account/bookings/${next.reference}?ticket=1`}>
                <QrCode size={18} aria-hidden /> {t("overview.next.ticket")}
              </Link>
            )}
          </>
        ) : (
          <EmptyState title={t("overview.next.none")} action={{ href: "/pitches", label: t("overview.next.find") }} />
        )}
      </section>

      <section className="cz-card cz-stack" aria-labelledby="attention-title">
        <h2 className="cz-h3" id="attention-title">
          {t("overview.actions")}
        </h2>
        {actions.length === 0 ? (
          <p className="cz-muted">{t("overview.allGood")}</p>
        ) : (
          <ul className="cz-list-plain">
            {actions.map((a) => (
              <li key={a.key} className="cz-row cz-row--between" style={{ gap: 12, paddingBlock: 6 }}>
                <span>{t(a.key)}</span>
                <Link className="cz-btn cz-btn--outline cz-btn--sm" href={a.href}>
                  {t("overview.action.go")} <ArrowRight size={14} aria-hidden className="cz-flip" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth/session";
import { formatDate } from "@/lib/i18n/format";
import { ReviewForm } from "@/modules/customer/components/account/ReviewForm";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { Stars } from "@/modules/customer/components/ui/Stars";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "My reviews" };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const sp = await searchParams;
  const user = await requireCustomer("/account/reviews");
  const { t, locale } = await getT();
  const repo = getRepository();
  const [toRateRes, mineRes] = await Promise.all([
    safeCall(() => repo.listReviewableBookings(user.id)),
    safeCall(() => repo.listMyReviews(user.id)),
  ]);
  if (!toRateRes.ok) return <ResultError error={toRateRes.error} />;
  if (!mineRes.ok) return <ResultError error={mineRes.error} />;

  const toRate = toRateRes.data.filter((b) => !b.existingReviewId);
  const mine = mineRes.data;
  const bookingFor = (reviewId: string) => toRateRes.data.find((b) => b.existingReviewId === reviewId);

  return (
    <>
      <div>
        <h1 className="cz-h1">{t("reviews.title")}</h1>
        <p className="cz-muted">{t("reviews.rule")}</p>
      </div>

      <section className="cz-stack" aria-labelledby="to-rate">
        <h2 className="cz-h2" id="to-rate">
          {t("reviews.toWrite")}
        </h2>
        {toRate.length === 0 ? (
          <EmptyState title={t("reviews.none.toWrite")} />
        ) : (
          toRate.map((b) => (
            <details key={b.bookingReference} className="cz-card cz-details" open={sp.booking === b.bookingReference}>
              <summary>
                {b.pitchName} · {b.facilityName} — {t("reviews.gameOn", { date: formatDate(b.date, locale, "long") })}
              </summary>
              <ReviewForm bookingReference={b.bookingReference} />
            </details>
          ))
        )}
      </section>

      <section className="cz-stack" aria-labelledby="mine">
        <h2 className="cz-h2" id="mine">
          {t("reviews.mine")}
        </h2>
        {mine.length === 0 ? (
          <EmptyState title={t("reviews.none.mine")} />
        ) : (
          mine.map((r) => {
            const source = bookingFor(r.id);
            return (
              <article key={r.id} className="cz-card cz-stack">
                <div className="cz-row cz-row--between" style={{ flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <Link className="cz-link" href={`/pitches/${r.pitchSlug}`}>
                      {r.pitchName}
                    </Link>
                    <p className="cz-small cz-muted">{r.facilityName}</p>
                  </div>
                  <span className="cz-small cz-muted">{formatDate(r.updatedAt.slice(0, 10), locale, "long")}</span>
                </div>
                <div className="cz-pitch__ratings">
                  <span>
                    <span className="cz-muted">{t("reviews.pitchRating")} </span>
                    <Stars value={r.pitchRating} size={14} label={`${t("reviews.pitchRating")}: ${r.pitchRating}/5`} />
                  </span>
                  <span>
                    <span className="cz-muted">{t("reviews.facilityRating")} </span>
                    <Stars value={r.facilityRating} size={14} label={`${t("reviews.facilityRating")}: ${r.facilityRating}/5`} />
                  </span>
                </div>
                {r.comment && <p>{r.comment}</p>}
                {source && (
                  <details className="cz-details" open={sp.booking === source.bookingReference}>
                    <summary>{t("reviews.edit")}</summary>
                    <ReviewForm
                      bookingReference={source.bookingReference}
                      existing={{
                        pitchRating: r.pitchRating,
                        facilityRating: r.facilityRating,
                        comment: r.comment,
                        photos: r.photos,
                      }}
                    />
                  </details>
                )}
              </article>
            );
          })
        )}
      </section>
    </>
  );
}

import Link from "next/link";
import { ArrowRight, BadgeCheck, Camera, CalendarCheck, CreditCard, Eye, ShieldCheck, Star } from "lucide-react";
import { formatNumber } from "@/lib/i18n/format";
import { PitchCard } from "@/modules/customer/components/pitch/PitchCard";
import { Rail } from "@/modules/customer/components/home/Rail";
import { SearchBar } from "@/modules/customer/components/home/SearchBar";
import { Stars } from "@/modules/customer/components/ui/Stars";
import { ResultError } from "@/modules/customer/components/ui/states";
import { neighbourhoodName } from "@/modules/customer/config/cities";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { todayInCasablanca } from "@/modules/customer/domain/booking-rules";
import { getT } from "@/modules/customer/i18n/server";
import type { MessageKey } from "@/modules/customer/i18n";

export default async function HomePage() {
  const { t, locale } = await getT();
  const today = todayInCasablanca();

  const [featured, stats, reviews] = await Promise.all([
    safeCall(() => getRepository().getFeaturedPitches(6, today)),
    safeCall(() => getRepository().getPublicStats()),
    safeCall(() => getRepository().getRecentReviews(3)),
  ]);

  const how = [1, 2, 3] as const;
  const why = [
    { n: 1, Icon: BadgeCheck },
    { n: 2, Icon: Eye },
    { n: 3, Icon: CreditCard },
    { n: 4, Icon: ShieldCheck },
  ] as const;
  const trust = [BadgeCheck, Camera, Star, CalendarCheck] as const;
  const faqs = [1, 2, 3, 4, 5] as const;

  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <section className="cz-hero">
        <div className="cz-container">
          <p className="cz-hero__badge">{t("home.hero.badge")}</p>
          <div className="cz-hero__wordmark" aria-hidden>
            CASANIM
          </div>
          <h1>{t("home.hero.title")}</h1>
          <p className="cz-hero__sub">{t("home.hero.sub")}</p>
          <div className="cz-hero__cta">
            <Link href="/pitches" className="cz-btn cz-btn--lg">
              {t("home.hero.cta")} <ArrowRight size={18} aria-hidden className="cz-flip" />
            </Link>
            <Link href="/#how" className="cz-btn cz-btn--lg cz-btn--outline">
              {t("home.hero.cta2")}
            </Link>
          </div>

          {stats.ok && stats.data && (
            <div className="cz-stats">
              <div className="cz-stat">
                <strong>{formatNumber(stats.data.facilities, locale, 0)}</strong>
                <span>{t("home.stats.facilities")}</span>
              </div>
              <div className="cz-stat">
                <strong>{formatNumber(stats.data.completedBookings, locale, 0)}+</strong>
                <span>{t("home.stats.games")}</span>
              </div>
              <div className="cz-stat">
                <strong>{locale === "ar" ? "الدار البيضاء" : "Casablanca"}</strong>
                <span>{t("home.stats.city")}</span>
              </div>
            </div>
          )}

          <SearchBar t={t} locale={locale} />
        </div>
      </section>

      {/* ------------------------------------------------------------ featured */}
      <section className="cz-section cz-container" aria-labelledby="featured-title">
        <p className="cz-kicker">{t("home.featured.kicker")}</p>
        <div className="cz-row cz-row--between" style={{ alignItems: "flex-end", marginBlockEnd: 16 }}>
          <div>
            <h2 className="cz-h2" id="featured-title">{t("home.featured.title")}</h2>
            <p className="cz-muted" style={{ marginBlockStart: 6 }}>{t("home.featured.sub")}</p>
          </div>
          <Link href="/pitches" className="cz-btn cz-btn--ghost">
            {t("action.viewAll")} <ArrowRight size={16} aria-hidden className="cz-flip" />
          </Link>
        </div>
        {!featured.ok ? (
          <ResultError error={featured.error} />
        ) : featured.data.length === 0 ? (
          <p className="cz-state">{t("home.featured.empty")}</p>
        ) : (
          <Rail>
            {featured.data.map((s) => (
              <PitchCard key={s.pitch.id} summary={s} t={t} locale={locale} />
            ))}
          </Rail>
        )}
      </section>

      {/* --------------------------------------------------------- how it works */}
      <section id="how" className="cz-section cz-container" aria-labelledby="how-title" style={{ scrollMarginTop: 90 }}>
        <h2 className="cz-h2" id="how-title" style={{ marginBlockEnd: 24 }}>{t("home.how.title")}</h2>
        <ol className="cz-grid cz-grid--3" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {how.map((n) => (
            <li key={n} className="cz-card">
              <div className="cz-step-num" aria-hidden>{n}</div>
              <h3 className="cz-h3">{t(`home.how.${n}.title` as MessageKey)}</h3>
              <p className="cz-muted" style={{ marginBlockStart: 8 }}>{t(`home.how.${n}.body` as MessageKey)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------------ why */}
      <section className="cz-section cz-container" aria-labelledby="why-title">
        <p className="cz-kicker">{t("home.why.kicker")}</p>
        <h2 className="cz-h2" id="why-title" style={{ marginBlockEnd: 24 }}>{t("home.why.title")}</h2>
        <div className="cz-grid cz-grid--4">
          {why.map(({ n, Icon }) => (
            <div key={n} className="cz-card">
              <div className="cz-feature-icon"><Icon aria-hidden /></div>
              <h3 className="cz-h3" style={{ fontSize: 18 }}>{t(`home.why.${n}.title` as MessageKey)}</h3>
              <p className="cz-muted cz-small" style={{ marginBlockStart: 8 }}>{t(`home.why.${n}.body` as MessageKey)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------- trust */}
      <section id="trust" className="cz-section cz-container" aria-labelledby="trust-title" style={{ scrollMarginTop: 90 }}>
        <div className="cz-card cz-card--accent" style={{ padding: "clamp(24px, 5vw, 48px)" }}>
          <p className="cz-kicker" style={{ color: "#cfe6c8" }}>{t("home.trust.kicker")}</p>
          <h2 className="cz-h2" id="trust-title" style={{ marginBlockEnd: 24, maxWidth: "24ch" }}>{t("home.trust.title")}</h2>
          <ul className="cz-grid cz-grid--2" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {trust.map((Icon, i) => (
              <li key={i} className="cz-row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                <Icon aria-hidden style={{ flex: "none", marginBlockStart: 2, color: "#f4d778" }} />
                <span>{t(`home.trust.${i + 1}` as MessageKey)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* -------------------------------------------------------------- reviews */}
      {reviews.ok && reviews.data.length > 0 && (
        <section className="cz-section cz-container" aria-labelledby="reviews-title">
          <p className="cz-kicker">{t("home.reviews.kicker")}</p>
          <h2 className="cz-h2" id="reviews-title" style={{ marginBlockEnd: 24 }}>{t("home.reviews.title")}</h2>
          <div className="cz-grid cz-grid--3">
            {reviews.data.map((r) => (
              <figure key={r.id} className="cz-quote" style={{ margin: 0 }}>
                <Stars
                  value={(r.pitchRating + r.facilityRating) / 2}
                  showValue={false}
                  label={t("rating.outOf", { value: ((r.pitchRating + r.facilityRating) / 2).toFixed(1) })}
                />
                <blockquote>“{r.comment}”</blockquote>
                <figcaption style={{ display: "contents" }}>
                  <footer>
                    <span className="cz-avatar" aria-hidden>{r.authorName.charAt(0).toUpperCase()}</span>
                    <span>
                      <strong>{r.authorName}</strong>
                      <br />
                      <span className="cz-small cz-muted">
                        {r.facilityName}
                        {r.neighbourhoodId ? ` · ${neighbourhoodName("casablanca", r.neighbourhoodId, locale)}` : ""}
                      </span>
                    </span>
                  </footer>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* ------------------------------------------------------------------ FAQ */}
      <section id="faq" className="cz-section cz-container" aria-labelledby="faq-title" style={{ scrollMarginTop: 90 }}>
        <div style={{ textAlign: "center", marginBlockEnd: 24 }}>
          <p className="cz-kicker">{t("home.faq.kicker")}</p>
          <h2 className="cz-h2" id="faq-title">{t("home.faq.title")}</h2>
        </div>
        <div className="cz-faq">
          {faqs.map((n) => (
            <details key={n}>
              <summary>{t(`home.faq.${n}.q` as MessageKey)}</summary>
              <p>{t(`home.faq.${n}.a` as MessageKey)}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

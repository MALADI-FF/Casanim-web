import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";
import { ExternalLink, MapPin, Phone, ShieldCheck } from "lucide-react";
import { formatDate, formatMoney, formatWeekdayIndex } from "@/lib/i18n/format";
import { mapsUrl } from "@/lib/geo";
import { getSessionUser } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/data-mode";
import { togglePitchFavouriteAction } from "@/modules/customer/actions/engagement";
import { AvailabilityPanel } from "@/modules/customer/components/pitch/AvailabilityPanel";
import { Gallery } from "@/modules/customer/components/pitch/Gallery";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { ResultError } from "@/modules/customer/components/ui/states";
import { Stars } from "@/modules/customer/components/ui/Stars";
import { TrustBadges } from "@/modules/customer/components/ui/TrustBadges";
import { neighbourhoodName } from "@/modules/customer/config/cities";
import { BOOKING_POLICY } from "@/modules/customer/config/policy";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { isValidDate, isValidTime, todayInCasablanca } from "@/modules/customer/domain/booking-rules";
import { getT } from "@/modules/customer/i18n/server";
import { AMENITY_ICONS, AMENITY_ORDER } from "@/modules/customer/lib/icons";
import { Heart } from "lucide-react";

type Params = Promise<{ slug: string }>;
type Search = Promise<{ date?: string; time?: string }>;

const loadPitch = cache((slug: string) => safeCall(() => getRepository().getPitchBySlug(slug)));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const res = await loadPitch(slug);
  if (!res.ok || !res.data) return {};
  const { t } = await getT();
  return {
    title: `${res.data.name} · ${res.data.facility.name}`,
    description: t("pitch.pricing.body", { price: formatMoney(res.data.pricePerHour, "fr") }),
  };
}

export default async function PitchDetailPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { slug } = await params;
  const sp = await searchParams;
  const { t, locale } = await getT();

  const pitchRes = await loadPitch(slug);
  if (!pitchRes.ok) {
    return (
      <div className="cz-container" style={{ paddingBlock: "48px" }}>
        <ResultError error={pitchRes.error} />
      </div>
    );
  }
  const pitch = pitchRes.data;
  if (!pitch) notFound();

  const repo = getRepository();
  const today = todayInCasablanca();
  const horizon = Math.min(BOOKING_POLICY.bookingHorizonDays, pitch.bookingRules.maxAdvanceDays + 1);
  const user = await getSessionUser();
  const customer = user?.role === "customer" ? user : null;

  const [availabilityRes, reviewsRes, favouritesRes, waitlistRes] = await Promise.all([
    safeCall(() => repo.getAvailability(pitch.id, today, horizon)),
    safeCall(() => repo.getPitchReviews(pitch.id, 12)),
    customer ? safeCall(() => repo.listFavourites(customer.id)) : Promise.resolve(null),
    customer ? safeCall(() => repo.listWaitlist(customer.id)) : Promise.resolve(null),
  ]);

  const days = availabilityRes.ok ? availabilityRes.data : [];
  const requestedDate = isValidDate(sp.date) && days.some((d) => d.date === sp.date) ? sp.date : null;
  const initialDate =
    requestedDate ??
    days.find((d) => d.slots.some((s) => s.status === "available"))?.date ??
    days[0]?.date ??
    today;
  const requestedTime = isValidTime(sp.time) ? sp.time : null;
  const initialStart =
    requestedTime && days.find((d) => d.date === initialDate)?.slots.some((s) => s.start === requestedTime && s.status !== "past" && s.status !== "unavailable")
      ? requestedTime
      : null;

  const pitchFavourite =
    favouritesRes?.ok ? favouritesRes.data.find((f) => f.kind === "pitch" && f.pitchId === pitch.id) : undefined;
  const waitlistKeys =
    waitlistRes?.ok
      ? waitlistRes.data
          .filter((w) => w.pitchId === pitch.id && w.status === "waiting")
          .map((w) => `${w.date}|${w.start}`)
      : [];

  const f = pitch.facility;
  const hood = neighbourhoodName(f.cityId, f.neighbourhoodId, locale);
  const todayWeekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  // Monday-first ordering reads naturally in Morocco.
  const hoursOrdered = [...pitch.openingHours].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7));
  const amenities = AMENITY_ORDER.filter((a) => pitch.amenities.includes(a));
  const reviews = reviewsRes.ok ? reviewsRes.data : [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsActivityLocation",
    name: `${pitch.name} — ${f.name}`,
    address: f.address,
    geo: { "@type": "GeoCoordinates", latitude: f.latitude, longitude: f.longitude },
    ...(pitch.ratingAverage !== null && pitch.ratingCount > 0
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: pitch.ratingAverage, reviewCount: pitch.ratingCount } }
      : {}),
  };

  return (
    <div className="cz-container cz-has-stickybar" style={{ paddingBlock: "28px 56px" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="cz-small cz-muted" style={{ marginBlockEnd: 14 }}>
        <Link href="/pitches" className="cz-link">
          {t("pitch.breadcrumb.pitches")}
        </Link>{" "}
        / <span aria-current="page">{pitch.name}</span>
      </nav>

      <div className="cz-pitch-areas">
        <div className="cz-pitch-areas__top cz-stack cz-stack--lg">
          <header className="cz-stack">
            <div className="cz-row cz-row--between" style={{ alignItems: "flex-start", gap: 16 }}>
              <div>
                <h1 className="cz-h1">{pitch.name}</h1>
                <p className="cz-lead">{t("pitch.at", { facility: f.name })}</p>
              </div>
              {customer ? (
                <ActionForm action={togglePitchFavouriteAction} className="cz-favform">
                  <input type="hidden" name="pitchId" value={pitch.id} />
                  <input type="hidden" name="favouriteId" value={pitchFavourite?.id ?? ""} />
                  <SubmitButton className="cz-btn cz-btn--outline cz-btn--sm">
                    <Heart size={16} aria-hidden fill={pitchFavourite ? "currentColor" : "none"} />{" "}
                    {pitchFavourite ? t("pitch.fav.saved") : t("pitch.fav.save")}
                  </SubmitButton>
                </ActionForm>
              ) : (
                <Link
                  href={`/login?next=${encodeURIComponent(`/pitches/${pitch.slug}`)}`}
                  className="cz-btn cz-btn--outline cz-btn--sm"
                >
                  <Heart size={16} aria-hidden /> {t("pitch.fav.save")}
                </Link>
              )}
            </div>
            <p className="cz-pitch__meta">
              <MapPin size={16} aria-hidden /> {hood} · {f.address}
            </p>
            <div className="cz-pitch__ratings">
              <span>
                <span className="cz-muted">{t("rating.pitch")} </span>
                {pitch.ratingAverage !== null ? (
                  <>
                    <Stars
                      value={pitch.ratingAverage}
                      label={`${t("rating.pitch")}: ${t("rating.outOf", { value: pitch.ratingAverage.toFixed(1) })}`}
                    />{" "}
                    <span className="cz-muted">{t("rating.count", { n: pitch.ratingCount })}</span>
                  </>
                ) : (
                  <span className="cz-muted">{t("rating.none")}</span>
                )}
              </span>
              <span>
                <span className="cz-muted">{t("rating.facility")} </span>
                {f.ratingAverage !== null ? (
                  <>
                    <Stars
                      value={f.ratingAverage}
                      label={`${t("rating.facility")}: ${t("rating.outOf", { value: f.ratingAverage.toFixed(1) })}`}
                    />{" "}
                    <span className="cz-muted">{t("rating.count", { n: f.ratingCount })}</span>
                  </>
                ) : (
                  <span className="cz-muted">{t("rating.none")}</span>
                )}
              </span>
            </div>
            <TrustBadges badges={f.badges} t={t} />
          </header>
          <Gallery images={pitch.images} demoNote={isDemoMode()} />
        </div>

        <aside className="cz-pitch-areas__aside" aria-label={t("pitch.availability")}>
          {availabilityRes.ok ? (
            <AvailabilityPanel
              pitchId={pitch.id}
              slug={pitch.slug}
              pricePerHour={pitch.pricePerHour}
              days={days}
              initialDate={initialDate}
              initialStart={initialStart}
              signedIn={Boolean(customer)}
              waitlistKeys={waitlistKeys}
            />
          ) : (
            <ResultError error={availabilityRes.error} />
          )}
        </aside>

        <div className="cz-pitch-areas__details cz-stack cz-stack--lg">
          <section className="cz-card cz-stack">
            <h2 className="cz-h3">{t("pitch.about")}</h2>
            <p>{pitch.description[locale]}</p>
            <p className="cz-muted">{f.description[locale]}</p>
            <dl className="cz-facts">
              <div className="cz-fact">
                <dt>{t("pitch.dimensions")}</dt>
                <dd>
                  {t("pitch.dimensionsValue", { length: pitch.dimensions.lengthM, width: pitch.dimensions.widthM })}
                </dd>
              </div>
              <div className="cz-fact">
                <dt>{t("pitch.surface")}</dt>
                <dd>{pitch.surface[locale]}</dd>
              </div>
              <div className="cz-fact">
                <dt>{t("pitch.pricing")}</dt>
                <dd>
                  {formatMoney(pitch.pricePerHour, locale)} {t("misc.perHour")}
                </dd>
              </div>
            </dl>
          </section>

          {amenities.length > 0 && (
            <section className="cz-card cz-stack">
              <h2 className="cz-h3">{t("pitch.amenities")}</h2>
              <ul className="cz-amenities">
                {amenities.map((a) => {
                  const Icon = AMENITY_ICONS[a];
                  return (
                    <li key={a}>
                      <Icon size={20} aria-hidden /> {t(`amenity.${a}`)}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="cz-card cz-stack">
            <h2 className="cz-h3">{t("pitch.location")}</h2>
            <p>
              <strong>{f.name}</strong>
              <br />
              {f.address} — {hood}
            </p>
            <div className="cz-row" style={{ gap: 12, flexWrap: "wrap" }}>
              <a
                className="cz-btn cz-btn--outline cz-btn--sm"
                href={mapsUrl({ latitude: f.latitude, longitude: f.longitude })}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={16} aria-hidden /> {t("action.openMaps")}
              </a>
              {f.publicPhone && (
                <a className="cz-btn cz-btn--ghost cz-btn--sm" href={`tel:${f.publicPhone.replace(/\s/g, "")}`}>
                  <Phone size={16} aria-hidden /> <span dir="ltr">{f.publicPhone}</span>
                </a>
              )}
            </div>
          </section>

          <section className="cz-card cz-stack">
            <h2 className="cz-h3">{t("pitch.hours")}</h2>
            <table className="cz-hours">
              <tbody>
                {hoursOrdered.map((h) => (
                  <tr key={h.day} data-today={h.day === todayWeekday}>
                    <td>{formatWeekdayIndex(h.day, locale, "long")}</td>
                    <td dir="ltr">{h.closed ? t("pitch.closed") : `${h.open} – ${h.close === "00:00" ? "24:00" : h.close}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="cz-card cz-stack">
            <h2 className="cz-h3">{t("pitch.pricing")}</h2>
            <p>{t("pitch.pricing.body", { price: formatMoney(pitch.pricePerHour, locale) })}</p>
          </section>

          <section className="cz-card cz-stack">
            <h2 className="cz-h3">{t("pitch.rules")}</h2>
            <ul className="cz-list">
              <li>{t("pitch.rules.duration")}</li>
              <li>
                {t("pitch.rules.notice", {
                  days: pitch.bookingRules.maxAdvanceDays,
                  minutes: pitch.bookingRules.minNoticeMinutes,
                })}
              </li>
              <li>{t("pitch.rules.phone")}</li>
              {pitch.bookingRules.notes.map((n) => (
                <li key={n.en}>{n[locale]}</li>
              ))}
            </ul>
          </section>

          <section className="cz-card cz-stack">
            <h2 className="cz-h3">{t("pitch.cancellation")}</h2>
            <ul className="cz-policy-list">
              <li>{t("policy.online12")}</li>
              <li>{t("policy.onlineLate")}</li>
              <li>{t("policy.noShow")}</li>
              <li>{t("policy.facility")}</li>
              <li>{t("policy.payAtFacility")}</li>
            </ul>
            <Link href="/legal/cancellation" className="cz-link">
              {t("pitch.cancellation.link")}
            </Link>
          </section>

          <section className="cz-card cz-stack" aria-labelledby="reviews-title">
            <h2 className="cz-h3" id="reviews-title">
              {t("pitch.reviews.title")}
            </h2>
            {!reviewsRes.ok ? (
              <ResultError error={reviewsRes.error} />
            ) : reviews.length === 0 ? (
              <p className="cz-muted">{t("pitch.reviews.empty")}</p>
            ) : (
              <div>
                {reviews.map((r) => (
                  <article key={r.id} className="cz-review">
                    <div className="cz-review__head">
                      <strong>{r.authorName}</strong>
                      <span className="cz-small cz-muted">{formatDate(r.createdAt.slice(0, 10), locale, "long")}</span>
                    </div>
                    <div className="cz-pitch__ratings" style={{ marginBlock: 6 }}>
                      <span>
                        <span className="cz-muted">{t("rating.pitch")} </span>
                        <Stars value={r.pitchRating} size={14} label={`${t("rating.pitch")}: ${t("rating.outOf", { value: r.pitchRating })}`} />
                      </span>
                      <span>
                        <span className="cz-muted">{t("rating.facility")} </span>
                        <Stars value={r.facilityRating} size={14} label={`${t("rating.facility")}: ${t("rating.outOf", { value: r.facilityRating })}`} />
                      </span>
                    </div>
                    {r.comment && <p>{r.comment}</p>}
                    <p className="cz-small cz-muted" style={{ marginBlockStart: 6 }}>
                      <ShieldCheck size={14} aria-hidden style={{ verticalAlign: "-2px" }} /> {t("pitch.reviews.verified")}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="cz-card cz-card--flat cz-stack">
            <h2 className="cz-h3">{t("pitch.trust.title")}</h2>
            <TrustBadges badges={f.badges} t={t} />
          </section>
        </div>
      </div>
    </div>
  );
}

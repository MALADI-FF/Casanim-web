import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatDate, formatDistance, formatMoney } from "@/lib/i18n/format";
import { neighbourhoodName } from "../../config/cities";
import type { PitchSummary } from "../../domain/types";
import type { TFunction } from "../../i18n";
import { PitchImage } from "../ui/PitchImage";
import { Stars } from "../ui/Stars";
import { TrustBadges } from "../ui/TrustBadges";

export function PitchCard({
  summary,
  t,
  locale,
  query = "",
}: {
  summary: PitchSummary;
  t: TFunction;
  locale: Locale;
  /** Preserves the searched date/time when opening the pitch page. */
  query?: string;
}) {
  const { pitch, distanceKm, availableSlotCount, nextSlots, matchesRequestedTime, searchedDate } = summary;
  const f = pitch.facility;
  const dateLabel = formatDate(searchedDate, locale, "short");
  const hood = neighbourhoodName(f.cityId, f.neighbourhoodId, locale);

  return (
    <article className="cz-pitch">
      <div className="cz-pitch__media">
        <PitchImage image={pitch.images[0]} sizes="(max-width: 620px) 100vw, 400px" />
        {matchesRequestedTime === true && (
          <span className="cz-pitch__flag cz-badge cz-badge--success">{t("card.timeFree", { time: nextSlots[0] ?? "" })}</span>
        )}
      </div>
      <div className="cz-pitch__body">
        <div>
          <h3 className="cz-pitch__title">
            <Link href={`/pitches/${pitch.slug}${query}`}>{pitch.name}</Link>
          </h3>
          <p className="cz-pitch__meta">
            <span>{f.name}</span>
          </p>
          <p className="cz-pitch__meta">
            <MapPin size={15} aria-hidden /> {hood}
            {distanceKm !== null && <> · {t("card.distance", { distance: formatDistance(distanceKm, locale) })}</>}
          </p>
        </div>

        <div className="cz-pitch__ratings">
          <span>
            <span className="cz-muted">{t("card.pitchRating")} </span>
            {pitch.ratingAverage !== null ? (
              <Stars
                value={pitch.ratingAverage}
                size={14}
                label={`${t("rating.pitch")}: ${t("rating.outOf", { value: pitch.ratingAverage.toFixed(1) })}`}
              />
            ) : (
              <span className="cz-muted">{t("rating.none")}</span>
            )}
          </span>
          <span>
            <span className="cz-muted">{t("card.facilityRating")} </span>
            {f.ratingAverage !== null ? (
              <Stars
                value={f.ratingAverage}
                size={14}
                label={`${t("rating.facility")}: ${t("rating.outOf", { value: f.ratingAverage.toFixed(1) })}`}
              />
            ) : (
              <span className="cz-muted">{t("rating.none")}</span>
            )}
          </span>
        </div>

        <TrustBadges badges={f.badges} t={t} limit={3} />

        <div>
          <p className="cz-small" style={{ fontWeight: 600, color: (availableSlotCount ?? 0) > 0 ? "var(--cz-green-2)" : "var(--cz-red)" }}>
            {(availableSlotCount ?? 0) > 0
              ? t("card.slotsOn", { n: availableSlotCount ?? 0, date: dateLabel })
              : t("card.noSlots", { date: dateLabel })}
          </p>
          {nextSlots.length > 0 && (
            <div className="cz-timechips" style={{ marginBlockStart: 6 }}>
              {nextSlots.map((s) => (
                <span key={s} className="cz-chip cz-chip--sm">{s}</span>
              ))}
            </div>
          )}
        </div>

        <div className="cz-pitch__foot">
          <div className="cz-price">
            <small>{t("misc.from")} </small>
            {formatMoney(pitch.pricePerHour, locale)}
            <small> {t("misc.perHour")}</small>
          </div>
        </div>
      </div>
    </article>
  );
}

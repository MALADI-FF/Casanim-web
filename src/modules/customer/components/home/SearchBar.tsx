import { Calendar, Clock, MapPin } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { CITIES, DEFAULT_CITY_ID, getCity } from "../../config/cities";
import { todayInCasablanca } from "../../domain/booking-rules";
import type { TFunction } from "../../i18n";

export const TIME_OPTIONS = Array.from({ length: 16 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);

/** Hero search: submits a plain GET to /pitches (works without JavaScript). */
export function SearchBar({ t, locale }: { t: TFunction; locale: Locale }) {
  const city = getCity(DEFAULT_CITY_ID) ?? CITIES[0];
  return (
    <form className="cz-searchbar" action="/pitches" method="get" role="search" aria-label={t("home.search.label")}>
      <input type="hidden" name="city" value={city?.id ?? DEFAULT_CITY_ID} />
      <label>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <MapPin size={14} aria-hidden /> {t("home.search.area")}
        </span>
        <select name="area" defaultValue="">
          <option value="">{t("home.search.allAreas")}</option>
          {city?.neighbourhoods.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name[locale]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Calendar size={14} aria-hidden /> {t("home.search.date")}
        </span>
        <input type="date" name="date" min={todayInCasablanca()} />
      </label>
      <label>
        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Clock size={14} aria-hidden /> {t("home.search.time")}
        </span>
        <select name="time" defaultValue="">
          <option value="">{t("home.search.anyTime")}</option>
          {TIME_OPTIONS.map((time) => (
            <option key={time} value={time}>
              {time}
            </option>
          ))}
        </select>
      </label>
      <button type="submit">{t("home.search.submit")}</button>
    </form>
  );
}

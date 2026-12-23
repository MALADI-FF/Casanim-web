import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { TIME_OPTIONS } from "@/modules/customer/components/home/SearchBar";
import { FiltersToggle } from "@/modules/customer/components/pitch/FiltersToggle";
import { LocationControl } from "@/modules/customer/components/pitch/LocationControl";
import { PitchCard } from "@/modules/customer/components/pitch/PitchCard";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { CITIES, getCity } from "@/modules/customer/config/cities";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { todayInCasablanca } from "@/modules/customer/domain/booking-rules";
import { getT } from "@/modules/customer/i18n/server";
import { formatDate } from "@/lib/i18n/format";
import { AMENITY_ORDER } from "@/modules/customer/lib/icons";
import { parseSearchParams, toQueryString, type RawSearchParams } from "@/modules/customer/lib/search-params";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("pitches.title") };
}

export default async function PitchesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { t, locale } = await getT();
  const parsed = parseSearchParams(await searchParams);
  const { params, form } = parsed;
  const city = getCity(form.city);
  const result = await safeCall(() => getRepository().searchPitches(params));
  const today = todayInCasablanca();

  const carryQuery = [form.date && `date=${form.date}`, form.time && `time=${form.time}`].filter(Boolean).join("&");
  const detailQuery = carryQuery ? `?${carryQuery}` : "";

  const totalPages = result.ok ? Math.max(1, Math.ceil(result.data.total / result.data.pageSize)) : 1;
  const pageHref = (page: number) => `/pitches?${toQueryString(form, { page: String(page) })}`;

  return (
    <div className="cz-container" style={{ paddingBlock: "36px 56px" }}>
      <header style={{ marginBlockEnd: 24 }}>
        <p className="cz-kicker">{city?.name[locale]}</p>
        <h1 className="cz-h1">{t("pitches.title")}</h1>
        <p className="cz-muted" style={{ marginBlockStart: 8 }}>
          {t("pitches.subtitle", { city: city?.name[locale] ?? "" })}
        </p>
      </header>

      <form method="get" action="/pitches" role="search" className="cz-stack cz-stack--lg">
        {/* primary search: always visible */}
        <div className="cz-card cz-card--raised">
          <div className="cz-form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", alignItems: "end" }}>
            <label className="cz-field" style={{ gridColumn: "span 2" }}>
              <span className="cz-label">{t("pitches.search.q")}</span>
              <input className="cz-input" type="search" name="q" defaultValue={form.q} placeholder={t("pitches.search.placeholder")} />
            </label>
            <label className="cz-field">
              <span className="cz-label">{t("pitches.search.city")}</span>
              <select className="cz-select" name="city" defaultValue={form.city}>
                {CITIES.map((c) => (
                  <option key={c.id} value={c.id} disabled={!c.enabled}>
                    {c.name[locale]}
                    {c.enabled ? "" : ` (${t("pitches.search.comingSoon")})`}
                  </option>
                ))}
              </select>
            </label>
            <label className="cz-field">
              <span className="cz-label">{t("home.search.area")}</span>
              <select className="cz-select" name="area" defaultValue={form.area}>
                <option value="">{t("home.search.allAreas")}</option>
                {city?.neighbourhoods.map((n) => (
                  <option key={n.id} value={n.id}>{n.name[locale]}</option>
                ))}
              </select>
            </label>
            <label className="cz-field">
              <span className="cz-label">{t("home.search.date")}</span>
              <input className="cz-input" type="date" name="date" min={today} defaultValue={form.date} />
            </label>
            <label className="cz-field">
              <span className="cz-label">{t("home.search.time")}</span>
              <select className="cz-select" name="time" defaultValue={form.time}>
                <option value="">{t("home.search.anyTime")}</option>
                {TIME_OPTIONS.map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </label>
            <button type="submit" className="cz-btn">
              <Search size={18} aria-hidden /> {t("pitches.search.submit")}
            </button>
          </div>
        </div>

        <div className="cz-discovery">
          <aside aria-label={t("pitches.filters.title")}>
            <FiltersToggle>
              <div className="cz-filter-group">
                <label className="cz-field">
                  <span className="cz-label">{t("pitches.sort.label")}</span>
                  <select className="cz-select" name="sort" defaultValue={form.sort}>
                    <option value="distance">{t("pitches.sort.distance")}</option>
                    <option value="price">{t("pitches.sort.price")}</option>
                    <option value="rating">{t("pitches.sort.rating")}</option>
                  </select>
                </label>
                {form.sort === "distance" && !parsed.hasOrigin && (
                  <p className="cz-help">{t("location.needed")}</p>
                )}
              </div>

              <div className="cz-filter-group">
                <LocationControl neighbourhoods={city?.neighbourhoods ?? []} near={form.near} lat={form.lat} lng={form.lng} />
              </div>

              <div className="cz-filter-group">
                <label className="cz-field">
                  <span className="cz-label">{t("pitches.filters.price")}</span>
                  <select className="cz-select" name="price" defaultValue={form.price}>
                    <option value="">{t("pitches.filters.anyPrice")}</option>
                    {[250, 300, 350, 400].map((p) => (
                      <option key={p} value={p}>≤ {p} DH</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="cz-filter-group">
                <span className="cz-label">{t("pitches.filters.availability")}</span>
                <label className="cz-check">
                  <input type="checkbox" name="avail" value="1" defaultChecked={form.avail} />
                  <span>{t("pitches.filters.availableOnly")}</span>
                </label>
              </div>

              <div className="cz-filter-group">
                <label className="cz-field">
                  <span className="cz-label">{t("pitches.filters.rating")}</span>
                  <select className="cz-select" name="rating" defaultValue={form.rating}>
                    <option value="">{t("pitches.filters.anyRating")}</option>
                    <option value="4">{t("pitches.filters.ratingUp", { n: "4" })}</option>
                    <option value="4.5">{t("pitches.filters.ratingUp", { n: "4.5" })}</option>
                  </select>
                </label>
              </div>

              <fieldset className="cz-filter-group" style={{ border: 0, margin: 0, padding: "16px 0 0" }}>
                <legend className="cz-label" style={{ padding: 0 }}>{t("pitches.filters.amenities")}</legend>
                {AMENITY_ORDER.map((a) => (
                  <label key={a} className="cz-check">
                    <input type="checkbox" name="amenity" value={a} defaultChecked={form.amenities.includes(a)} />
                    <span>{t(`amenity.${a}`)}</span>
                  </label>
                ))}
              </fieldset>

              <div className="cz-row" style={{ marginBlockStart: 12 }}>
                <button type="submit" className="cz-btn cz-btn--sm">{t("pitches.filters.apply")}</button>
                <Link href="/pitches" className="cz-btn cz-btn--ghost cz-btn--sm">{t("pitches.filters.clear")}</Link>
              </div>
            </FiltersToggle>
          </aside>

          <section aria-live="polite">
            {!result.ok ? (
              <ResultError error={result.error} />
            ) : (
              <>
                <p className="cz-muted" style={{ marginBlockEnd: 16 }}>
                  <strong style={{ color: "var(--cz-green)" }}>{t("pitches.results.count", { n: result.data.total })}</strong>{" "}
                  {t("pitches.results.for", { date: formatDate(form.date || today, locale, "long") })}
                  {form.time && ` ${t("pitches.results.atTime", { time: form.time })}`}
                </p>
                {result.data.items.length === 0 ? (
                  <EmptyState
                    title={t("pitches.results.empty.title")}
                    body={t("pitches.results.empty.body")}
                    action={{ href: "/pitches", label: t("pitches.filters.clear") }}
                  />
                ) : (
                  <div className="cz-results">
                    {result.data.items.map((s) => (
                      <PitchCard key={s.pitch.id} summary={s} t={t} locale={locale} query={detailQuery} />
                    ))}
                  </div>
                )}
                {totalPages > 1 && (
                  <nav className="cz-pager" aria-label={t("pitches.page", { page: result.data.page, pages: totalPages })}>
                    {result.data.page > 1 ? (
                      <Link className="cz-btn cz-btn--outline cz-btn--sm" href={pageHref(result.data.page - 1)}>{t("pitches.prev")}</Link>
                    ) : (
                      <span className="cz-btn cz-btn--outline cz-btn--sm" aria-disabled="true">{t("pitches.prev")}</span>
                    )}
                    <span className="cz-small">{t("pitches.page", { page: result.data.page, pages: totalPages })}</span>
                    {result.data.page < totalPages ? (
                      <Link className="cz-btn cz-btn--outline cz-btn--sm" href={pageHref(result.data.page + 1)}>{t("pitches.nextPage")}</Link>
                    ) : (
                      <span className="cz-btn cz-btn--outline cz-btn--sm" aria-disabled="true">{t("pitches.nextPage")}</span>
                    )}
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </form>
    </div>
  );
}

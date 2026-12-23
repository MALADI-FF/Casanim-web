import type { Metadata } from "next";
import Link from "next/link";
import { Bell, BellOff, Heart, Trash2 } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { formatDate, formatInstant, formatWeekdayIndex } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/config";
import {
  createAlertAction,
  deleteAlertAction,
  leaveWaitlistAction,
  removeFavouriteAction,
  setAlertActiveAction,
} from "@/modules/customer/actions/engagement";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { todayInCasablanca } from "@/modules/customer/domain/booking-rules";
import type { AvailabilityAlert, Favourite } from "@/modules/customer/domain/types";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Favourites & alerts" };

const TABS = ["pitches", "slots", "intervals", "alerts", "waitlist"] as const;
type Tab = (typeof TABS)[number];
const HOURS = Array.from({ length: 16 }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);

function weekdayLabel(day: number | null, locale: Locale) {
  return day === null ? "" : formatWeekdayIndex(day, locale, "long");
}

export default async function FavouritesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "pitches";
  const user = await requireCustomer("/account/favourites");
  const { t, locale } = await getT();
  const repo = getRepository();

  const [favRes, alertRes, waitRes] = await Promise.all([
    safeCall(() => repo.listFavourites(user.id)),
    safeCall(() => repo.listAlerts(user.id)),
    safeCall(() => repo.listWaitlist(user.id)),
  ]);
  const pitchOptions =
    tab === "alerts"
      ? await safeCall(() =>
          repo.searchPitches({ cityId: "casablanca", sort: "rating", page: 1, pageSize: 50 }),
        )
      : null;

  const counts: Record<Tab, number | null> = {
    pitches: favRes.ok ? favRes.data.filter((f) => f.kind === "pitch").length : null,
    slots: favRes.ok ? favRes.data.filter((f) => f.kind === "slot").length : null,
    intervals: favRes.ok ? favRes.data.filter((f) => f.kind === "interval").length : null,
    alerts: alertRes.ok ? alertRes.data.length : null,
    waitlist: waitRes.ok ? waitRes.data.filter((w) => w.status === "waiting" || w.status === "notified").length : null,
  };

  const favList = (kind: Favourite["kind"]) => {
    if (!favRes.ok) return <ResultError error={favRes.error} />;
    const items = favRes.data.filter((f) => f.kind === kind);
    if (items.length === 0) {
      return (
        <EmptyState
          title={t(`fav.empty.${kind === "pitch" ? "pitches" : kind === "slot" ? "slots" : "intervals"}`)}
          action={{ href: "/pitches", label: t("fav.browse") }}
        />
      );
    }
    return (
      <div className="cz-stack">
        {items.map((f) => (
          <div key={f.id} className="cz-card cz-row cz-row--between" style={{ gap: 12, flexWrap: "wrap" }}>
            <div style={{ minWidth: 0 }}>
              <Link href={`/pitches/${f.pitchSlug}`} className="cz-link">
                {f.pitchName}
              </Link>
              <p className="cz-small cz-muted">{f.facilityName}</p>
              {kind !== "pitch" && f.start && (
                <p className="cz-small" dir="ltr" style={{ textAlign: "start" }}>
                  {t("fav.slotLine", { day: weekdayLabel(f.weekday, locale), start: f.start, end: f.end ?? "" })}
                </p>
              )}
            </div>
            <ActionForm action={removeFavouriteAction} className="cz-favform">
              <input type="hidden" name="id" value={f.id} />
              <SubmitButton className="cz-btn cz-btn--ghost cz-btn--sm" aria-label={`${t("action.remove")}: ${f.pitchName}`}>
                <Trash2 size={16} aria-hidden /> {t("action.remove")}
              </SubmitButton>
            </ActionForm>
          </div>
        ))}
      </div>
    );
  };

  const alertWhen = (a: AvailabilityAlert) =>
    a.date ? formatDate(a.date, locale, "long") : weekdayLabel(a.weekday, locale);

  return (
    <>
      <div>
        <h1 className="cz-h1">{t("fav.title")}</h1>
        <p className="cz-muted">{t("fav.note")}</p>
      </div>
      <nav className="cz-tabs" aria-label={t("fav.title")}>
        {TABS.map((id) => (
          <Link key={id} href={`/account/favourites?tab=${id}`} aria-current={id === tab ? "page" : undefined}>
            {t(`fav.tab.${id}`)}
            {counts[id] !== null ? ` (${counts[id]})` : ""}
          </Link>
        ))}
      </nav>

      {tab === "pitches" && favList("pitch")}
      {tab === "slots" && favList("slot")}
      {tab === "intervals" && favList("interval")}

      {tab === "alerts" && (
        <div className="cz-stack cz-stack--lg">
          {!alertRes.ok ? (
            <ResultError error={alertRes.error} />
          ) : alertRes.data.length === 0 ? (
            <EmptyState title={t("fav.empty.alerts")} />
          ) : (
            <div className="cz-stack">
              {alertRes.data.map((a) => (
                <div key={a.id} className="cz-card cz-row cz-row--between" style={{ gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0 }}>
                    <Link href={`/pitches/${a.pitchSlug}`} className="cz-link">
                      {a.pitchName}
                    </Link>
                    <p className="cz-small" dir="auto">
                      {t("alert.window", { when: alertWhen(a), from: a.from, to: a.to })}
                    </p>
                    <span className={`cz-badge cz-badge--${a.active ? "success" : "neutral"}`}>
                      {a.active ? <Bell size={12} aria-hidden /> : <BellOff size={12} aria-hidden />}{" "}
                      {a.active ? t("alert.active") : t("alert.paused")}
                    </span>
                  </div>
                  <div className="cz-row" style={{ gap: 8 }}>
                    <ActionForm action={setAlertActiveAction} className="cz-favform">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="active" value={a.active ? "0" : "1"} />
                      <SubmitButton className="cz-btn cz-btn--outline cz-btn--sm">
                        {a.active ? t("alert.pause") : t("alert.resume")}
                      </SubmitButton>
                    </ActionForm>
                    <ActionForm action={deleteAlertAction} className="cz-favform">
                      <input type="hidden" name="id" value={a.id} />
                      <SubmitButton className="cz-btn cz-btn--ghost cz-btn--sm" aria-label={`${t("action.remove")}: ${a.pitchName}`}>
                        <Trash2 size={16} aria-hidden />
                      </SubmitButton>
                    </ActionForm>
                  </div>
                </div>
              ))}
            </div>
          )}

          <section className="cz-card cz-stack" aria-labelledby="new-alert">
            <h2 className="cz-h3" id="new-alert">
              {t("alert.new")}
            </h2>
            {pitchOptions && !pitchOptions.ok ? (
              <ResultError error={pitchOptions.error} />
            ) : (
              <ActionForm action={createAlertAction} resetOnSuccess>
                <div className="cz-form-grid">
                  <label className="cz-field">
                    <span className="cz-label">{t("alert.form.pitch")}</span>
                    <select className="cz-select" name="pitchId" required>
                      {pitchOptions?.ok &&
                        pitchOptions.data.items.map(({ pitch: p }) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.facility.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="cz-field">
                    <span className="cz-label">{t("alert.form.date")}</span>
                    <input className="cz-input" type="date" name="date" min={todayInCasablanca()} required />
                  </label>
                  <label className="cz-field">
                    <span className="cz-label">{t("alert.form.from")}</span>
                    <select className="cz-select" name="from" defaultValue="18:00">
                      {HOURS.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </select>
                  </label>
                  <label className="cz-field">
                    <span className="cz-label">{t("alert.form.to")}</span>
                    <select className="cz-select" name="to" defaultValue="22:00">
                      {[...HOURS.slice(1), "23:59"].map((h) => (
                        <option key={h} value={h}>
                          {h === "23:59" ? "24:00" : h}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <SubmitButton className="cz-btn">
                  <Heart size={16} aria-hidden /> {t("alert.form.create")}
                </SubmitButton>
              </ActionForm>
            )}
          </section>
        </div>
      )}

      {tab === "waitlist" &&
        (!waitRes.ok ? (
          <ResultError error={waitRes.error} />
        ) : waitRes.data.length === 0 ? (
          <EmptyState title={t("fav.empty.waitlist")} />
        ) : (
          <div className="cz-stack">
            <p className="cz-notice cz-notice--info">{t("waitlist.note")}</p>
            {waitRes.data.map((w) => (
              <div key={w.id} className="cz-card cz-row cz-row--between" style={{ gap: 12, flexWrap: "wrap" }}>
                <div style={{ minWidth: 0 }}>
                  <Link href={`/pitches/${w.pitchSlug}?date=${w.date}&time=${w.start}`} className="cz-link">
                    {w.pitchName}
                  </Link>
                  <p className="cz-small">
                    {formatDate(w.date, locale, "long")} · <span dir="ltr">{w.start}</span>
                  </p>
                  <span className={`cz-badge cz-badge--${w.status === "notified" ? "success" : w.status === "waiting" ? "warning" : "neutral"}`}>
                    {t(`waitlist.status.${w.status}`)}
                  </span>{" "}
                  {(w.status === "waiting" || w.status === "notified") && (
                    <span className="cz-small cz-muted">{t("waitlist.expires", { time: formatInstant(w.expiresAt, locale) })}</span>
                  )}
                </div>
                {w.status === "waiting" && (
                  <ActionForm action={leaveWaitlistAction} className="cz-favform">
                    <input type="hidden" name="id" value={w.id} />
                    <SubmitButton className="cz-btn cz-btn--outline cz-btn--sm">{t("waitlist.leave")}</SubmitButton>
                  </ActionForm>
                )}
              </div>
            ))}
          </div>
        ))}
    </>
  );
}

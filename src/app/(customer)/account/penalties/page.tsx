import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { formatDate, formatMoney } from "@/lib/i18n/format";
import { payDebtAction, submitReasonAction } from "@/modules/customer/actions/reviews-support";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Reliability & penalties" };

export default async function PenaltiesPage() {
  const user = await requireCustomer("/account/penalties");
  const { t, locale } = await getT();
  const res = await safeCall(() => getRepository().getReliability(user.id));
  if (!res.ok) return <ResultError error={res.error} />;
  const r = res.data;
  const level = r.bookingRestricted ? "restricted" : r.activeStrikes >= 2 ? "second" : r.activeStrikes === 1 ? "first" : "none";
  const waitingReason = r.incidents.filter((i) => i.reasonRequested && !i.customerReason);

  return (
    <>
      <div>
        <h1 className="cz-h1">{t("pen.title")}</h1>
        <p className="cz-muted">{t("pen.intro")}</p>
      </div>

      <section className="cz-card cz-stack" aria-labelledby="strikes">
        <h2 className="cz-h3" id="strikes">
          {t("pen.strikes")}
        </h2>
        <div className="cz-row" style={{ gap: 14, alignItems: "center" }}>
          <div className="cz-meter" data-level={Math.min(3, Math.max(r.activeStrikes, r.bookingRestricted ? 3 : 0))} aria-hidden>
            {[1, 2, 3].map((n) => (
              <i key={n} data-on={n <= Math.max(r.activeStrikes, r.bookingRestricted ? 3 : 0)} />
            ))}
          </div>
          <strong>{t("pen.strikesOf", { n: Math.min(3, r.activeStrikes) })}</strong>
        </div>
        {level === "none" ? (
          <p className="cz-notice cz-notice--success">{t("pen.level.none")}</p>
        ) : (
          <div className={`cz-notice cz-notice--${level === "first" ? "info" : level === "second" ? "warning" : "danger"}`} role="status">
            <div>
              <strong>{t(`pen.level.${level}.title`)}</strong>
              <br />
              {t(`pen.level.${level}.body`)}
            </div>
          </div>
        )}
        {r.activeStrikes > 0 && !r.bookingRestricted && (
          <p className="cz-small cz-muted">{t("pen.progress", { n: Math.min(2, r.consecutiveSuccessfulBookings) })}</p>
        )}
        <Link href="/legal/cancellation#reliability" className="cz-link cz-small">
          {t("pen.rulesLink")}
        </Link>
      </section>

      {waitingReason.map((i) => (
        <section key={i.id} className="cz-card cz-card--accent cz-stack" aria-label={t("pen.reason.title")}>
          <h2 className="cz-h3">{t("pen.reason.title")}</h2>
          <p className="cz-small cz-muted">
            {t(`pen.kind.${i.kind}`)} · <Link className="cz-link" href={`/account/bookings/${i.bookingReference}`}>{i.bookingReference}</Link> ·{" "}
            {formatDate(i.occurredAt.slice(0, 10), locale, "long")}
          </p>
          <ActionForm action={submitReasonAction} successKey="pen.reason.sent">
            <input type="hidden" name="incidentId" value={i.id} />
            <label className="cz-field">
              <span className="cz-sr-only">{t("pen.reason.title")}</span>
              <textarea className="cz-textarea" name="reason" rows={3} maxLength={600} required placeholder={t("pen.reason.placeholder")} />
            </label>
            <SubmitButton className="cz-btn">{t("pen.reason.submit")}</SubmitButton>
          </ActionForm>
        </section>
      ))}

      <section className="cz-stack" aria-labelledby="debts">
        <h2 className="cz-h2" id="debts">
          {t("pen.debts")}
        </h2>
        {r.debts.length === 0 ? (
          <p className="cz-muted">{t("pen.debts.none")}</p>
        ) : (
          r.debts.map((d) => (
            <div key={d.id} className="cz-card cz-stack cz-summary">
              <dl>
                <div>
                  <dt>{t("pen.debt.reason")}</dt>
                  <dd>{d.reason[locale]}</dd>
                </div>
                <div>
                  <dt>{t("pen.debt.amount")}</dt>
                  <dd>{formatMoney(d.amount, locale)}</dd>
                </div>
                <div>
                  <dt>{t("pen.debt.status")}</dt>
                  <dd>
                    <span className={`cz-badge cz-badge--${d.status === "paid" ? "success" : d.status === "processing" ? "warning" : "danger"}`}>
                      {t(`pen.debt.${d.status}`)}
                    </span>
                  </dd>
                </div>
              </dl>
              {d.status === "unpaid" && (
                <ActionForm action={payDebtAction}>
                  <input type="hidden" name="debtId" value={d.id} />
                  <SubmitButton className="cz-btn">
                    <CreditCard size={18} aria-hidden /> {t("pen.debt.pay", { amount: formatMoney(d.amount, locale) })}
                  </SubmitButton>
                </ActionForm>
              )}
            </div>
          ))
        )}
      </section>

      <section className="cz-stack" aria-labelledby="history">
        <h2 className="cz-h2" id="history">
          {t("pen.history")}
        </h2>
        {r.incidents.length === 0 ? (
          <p className="cz-muted">{t("pen.history.none")}</p>
        ) : (
          <ul className="cz-card cz-list-plain" style={{ padding: "4px 16px" }}>
            {r.incidents.map((i) => (
              <li key={i.id} style={{ paddingBlock: 12 }}>
                <div className="cz-row cz-row--between" style={{ flexWrap: "wrap", gap: 8 }}>
                  <strong>{t(`pen.kind.${i.kind}`)}</strong>
                  <span className="cz-small cz-muted">{formatDate(i.occurredAt.slice(0, 10), locale, "long")}</span>
                </div>
                <p className="cz-small">
                  <Link className="cz-link" href={`/account/bookings/${i.bookingReference}`}>
                    {i.bookingReference}
                  </Link>{" "}
                  · {i.active ? t("pen.counts") : t("pen.counted")}
                </p>
                {i.customerReason && <p className="cz-small cz-muted">{t("pen.yourReason", { reason: i.customerReason })}</p>}
              </li>
            ))}
          </ul>
        )}
        <p className="cz-small cz-muted">{t("pen.history.note")}</p>
      </section>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/i18n/format";
import { SupportChat } from "@/modules/customer/components/support/SupportChat";
import { ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Help & support" };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const sp = await searchParams;
  const { t, locale } = await getT();
  const user = await getSessionUser();
  const reference = sp.booking && /^[A-Za-z0-9-]{4,32}$/.test(sp.booking) ? sp.booking : null;

  let body: React.ReactNode;
  if (!user || user.role !== "customer") {
    body = (
      <div className="cz-card cz-state">
        <span className="cz-state__icon">
          <LifeBuoy aria-hidden />
        </span>
        <p>{t("support.signin")}</p>
        <Link className="cz-btn" href={`/login?next=${encodeURIComponent(reference ? `/support?booking=${reference}` : "/support")}`}>
          {t("auth.signInBtn")}
        </Link>
      </div>
    );
  } else {
    const repo = getRepository();
    const [threadRes, ticketsRes] = await Promise.all([
      safeCall(() => repo.getSupportThread(user.id, reference)),
      safeCall(() => repo.listTickets(user.id)),
    ]);
    if (!threadRes.ok) {
      body =
        threadRes.error.code === "NOT_CONNECTED" ? (
          <div className="cz-card cz-state" role="status">
            <span className="cz-state__icon">
              <LifeBuoy aria-hidden />
            </span>
            <h2>{t("support.unavailable.title")}</h2>
            <p>{t("support.unavailable.body")}</p>
          </div>
        ) : (
          <ResultError error={threadRes.error} />
        );
    } else if (threadRes.data.assistantMode === "none") {
      body = (
        <div className="cz-card cz-state" role="status">
          <h2>{t("support.unavailable.title")}</h2>
          <p>{t("support.unavailable.body")}</p>
        </div>
      );
    } else {
      body = (
        <div className="cz-stack cz-stack--lg">
          <div className="cz-card">
            <SupportChat thread={threadRes.data} />
          </div>
          <section className="cz-card cz-stack" aria-labelledby="tickets">
            <h2 className="cz-h3" id="tickets">
              {t("support.tickets")}
            </h2>
            {!ticketsRes.ok ? (
              <ResultError error={ticketsRes.error} />
            ) : ticketsRes.data.length === 0 ? (
              <p className="cz-muted">{t("support.tickets.none")}</p>
            ) : (
              <ul className="cz-list-plain">
                {ticketsRes.data.map((tk) => (
                  <li key={tk.id} className="cz-row cz-row--between" style={{ paddingBlock: 10, gap: 12, flexWrap: "wrap" }}>
                    <span>
                      <strong dir="ltr">{tk.reference}</strong> · {tk.subject}
                    </span>
                    <span className="cz-small cz-muted">{formatDate(tk.createdAt.slice(0, 10), locale, "short")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      );
    }
  }

  return (
    <div className="cz-container" style={{ paddingBlock: "36px 64px", maxWidth: 820 }}>
      <h1 className="cz-h1">{t("support.title")}</h1>
      <p className="cz-lead" style={{ marginBlockEnd: 20 }}>
        {t("support.sub")}
      </p>
      {body}
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { formatInstant, formatMoney } from "@/lib/i18n/format";
import { PrintButton } from "@/modules/customer/components/ui/PrintButton";
import { ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Receipt", robots: { index: false } };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireCustomer(`/account/payments/${id}`);
  const { t, locale } = await getT();
  const res = await safeCall(() => getRepository().getPayment(user.id, id));
  if (!res.ok) return <ResultError error={res.error} />;
  const p = res.data;
  if (!p) notFound();

  return (
    <>
      <div className="cz-row cz-row--between" data-noprint>
        <Link href="/account/payments" className="cz-link cz-small">
          <ArrowLeft size={14} aria-hidden className="cz-flip" style={{ verticalAlign: "-2px" }} /> {t("payments.title")}
        </Link>
        {p.receiptNumber && <PrintButton />}
      </div>
      <article className="cz-card cz-card--raised cz-stack cz-summary" aria-labelledby="receipt-title">
        <h1 className="cz-h2" id="receipt-title">
          {t("payments.receipt.title")}
        </h1>
        {p.receiptNumber ? (
          <>
            <dl>
              <div>
                <dt>{t("payments.receipt.number")}</dt>
                <dd dir="ltr">{p.receiptNumber}</dd>
              </div>
              <div>
                <dt>{t("payments.col.date")}</dt>
                <dd>{formatInstant(p.createdAt, locale)}</dd>
              </div>
              <div>
                <dt>{t("payments.col.description")}</dt>
                <dd>{p.description}</dd>
              </div>
              <div>
                <dt>{t("payments.col.kind")}</dt>
                <dd>{t(`payments.kind.${p.kind}`)}</dd>
              </div>
              {p.bookingReference && (
                <div>
                  <dt>{t("booking.ref")}</dt>
                  <dd dir="ltr">{p.bookingReference}</dd>
                </div>
              )}
              <div>
                <dt>{t("payments.col.status")}</dt>
                <dd>{t(`payments.status.${p.status}`)}</dd>
              </div>
              <div className="cz-total">
                <dt>{t("payments.col.amount")}</dt>
                <dd>{formatMoney(p.amount, locale)}</dd>
              </div>
            </dl>
            <p className="cz-small cz-muted">{t("payments.receipt.note")}</p>
          </>
        ) : (
          <p className="cz-notice cz-notice--info">{t("payments.receipt.unavailable")}</p>
        )}
      </article>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth/session";
import { formatDate, formatMoney } from "@/lib/i18n/format";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Payments & receipts" };

export default async function PaymentsPage() {
  const user = await requireCustomer("/account/payments");
  const { t, locale } = await getT();
  const res = await safeCall(() => getRepository().listPayments(user.id));
  if (!res.ok) return <ResultError error={res.error} />;
  const rows = [...res.data].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <h1 className="cz-h1">{t("payments.title")}</h1>
      {rows.length === 0 ? (
        <EmptyState title={t("payments.empty")} />
      ) : (
        <div className="cz-table-wrap">
          <table className="cz-table">
            <thead>
              <tr>
                <th>{t("payments.col.date")}</th>
                <th>{t("payments.col.description")}</th>
                <th>{t("payments.col.kind")}</th>
                <th>{t("payments.col.amount")}</th>
                <th>{t("payments.col.status")}</th>
                <th>{t("payments.col.receipt")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.createdAt.slice(0, 10), locale, "short")}</td>
                  <td>
                    {p.bookingReference ? (
                      <Link className="cz-link" href={`/account/bookings/${p.bookingReference}`}>
                        {p.description}
                      </Link>
                    ) : (
                      p.description
                    )}
                  </td>
                  <td>{t(`payments.kind.${p.kind}`)}</td>
                  <td>
                    {p.kind === "refund" ? "+" : ""}
                    {formatMoney(p.amount, locale)}
                  </td>
                  <td>
                    <span className={`cz-badge cz-badge--${p.status === "paid" || p.status === "refunded" ? "success" : p.status === "failed" ? "danger" : "warning"}`}>
                      {t(`payments.status.${p.status}`)}
                    </span>
                  </td>
                  <td>
                    {p.receiptNumber ? (
                      <Link className="cz-link" href={`/account/payments/${p.id}`}>
                        {t("payments.receipt.view")}
                      </Link>
                    ) : (
                      <span className="cz-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

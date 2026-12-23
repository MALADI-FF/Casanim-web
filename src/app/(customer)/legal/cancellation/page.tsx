import type { Metadata } from "next";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Cancellation & reliability" };

export default async function CancellationPolicyPage() {
  const { t } = await getT();
  return (
    <div className="cz-container" style={{ paddingBlock: "40px 72px" }}>
      <article className="cz-prose">
        <h1 className="cz-h1">{t("legal.cancellation.title")}</h1>
        <p className="cz-lead">{t("legal.cancellation.intro")}</p>

        <h2 id="cancellation">{t("policy.title")}</h2>
        <ul className="cz-policy-list">
          <li>{t("policy.online12")}</li>
          <li>{t("policy.onlineLate")}</li>
          <li>{t("policy.noShow")}</li>
          <li>{t("policy.facility")}</li>
          <li>{t("policy.payAtFacility")}</li>
        </ul>

        <h2 id="pending">{t("legal.pending.title")}</h2>
        <p>{t("legal.pending.body")}</p>

        <h2 id="changes">{t("legal.changes.title")}</h2>
        <p>{t("legal.changes.body")}</p>

        <h2 id="reliability">{t("legal.reliability.title")}</h2>
        <ul className="cz-list">
          <li>{t("legal.reliability.first")}</li>
          <li>{t("legal.reliability.second")}</li>
          <li>{t("legal.reliability.third")}</li>
          <li>{t("legal.reliability.reset")}</li>
        </ul>
      </article>
    </div>
  );
}

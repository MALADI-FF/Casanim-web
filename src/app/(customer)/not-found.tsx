import Link from "next/link";
import { Compass } from "lucide-react";
import { getT } from "@/modules/customer/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="cz-container" style={{ paddingBlock: "72px" }}>
      <div className="cz-card cz-state">
        <span className="cz-state__icon">
          <Compass aria-hidden />
        </span>
        <h1 className="cz-h2">{t("state.notFound.title")}</h1>
        <p>{t("state.notFound.body")}</p>
        <Link className="cz-btn" href="/">
          {t("state.goHome")}
        </Link>
      </div>
    </div>
  );
}

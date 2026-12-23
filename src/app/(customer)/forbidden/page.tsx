import type { Metadata } from "next";
import Link from "next/link";
import { ShieldX } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/types";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Access denied", robots: { index: false } };

/** Target of the middleware rewrite (HTTP 403) when a customer requests /admin or /partner. */
export default async function ForbiddenPage() {
  const { t } = await getT();
  const user = await getSessionUser();
  return (
    <div className="cz-container" style={{ paddingBlock: "72px" }}>
      <div className="cz-card cz-state" role="alert">
        <span className="cz-state__icon">
          <ShieldX aria-hidden />
        </span>
        <h1 className="cz-h2">{t("state.forbidden.title")}</h1>
        <p>{t("state.forbidden.body")}</p>
        <Link className="cz-btn" href={user ? homeForRole(user.role) : "/"}>
          {user ? t("auth.forbidden.cta") : t("state.goHome")}
        </Link>
      </div>
    </div>
  );
}

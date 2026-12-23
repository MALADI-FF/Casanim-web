"use client";

import { AlertTriangle } from "lucide-react";
import { useT } from "@/modules/customer/i18n/provider";

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  return (
    <div className="cz-container" style={{ paddingBlock: "72px" }}>
      <div className="cz-card cz-state cz-state--error" role="alert">
        <span className="cz-state__icon">
          <AlertTriangle aria-hidden />
        </span>
        <h1 className="cz-h2">{t("state.error.title")}</h1>
        <p>{t("state.error.body")}</p>
        <button type="button" className="cz-btn" onClick={reset}>
          {t("action.retry")}
        </button>
      </div>
    </div>
  );
}

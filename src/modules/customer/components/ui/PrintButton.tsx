"use client";

import { Printer } from "lucide-react";
import { useT } from "../../i18n/provider";

export function PrintButton() {
  const { t } = useT();
  return (
    <button type="button" className="cz-btn cz-btn--outline cz-btn--sm" onClick={() => window.print()}>
      <Printer size={16} aria-hidden /> {t("action.print")}
    </button>
  );
}

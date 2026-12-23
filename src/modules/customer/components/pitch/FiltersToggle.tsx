"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useT } from "../../i18n/provider";

/** Collapsible filter panel on mobile/tablet; always expanded on desktop (see CSS). */
export function FiltersToggle({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(true);
  const { t } = useT();
  return (
    <div className="cz-filters cz-card" data-collapsed={collapsed}>
      <button
        type="button"
        className="cz-btn cz-btn--outline cz-btn--block cz-filters__toggle"
        aria-expanded={!collapsed}
        aria-controls="cz-filters-body"
        onClick={() => setCollapsed((c) => !c)}
      >
        <SlidersHorizontal size={16} aria-hidden /> {t("pitches.filters.show")}
      </button>
      <div id="cz-filters-body" className="cz-filters__body">
        <h2 className="cz-card__title cz-hide-mobile" style={{ marginBlockEnd: 16 }}>{t("pitches.filters.title")}</h2>
        {children}
      </div>
    </div>
  );
}

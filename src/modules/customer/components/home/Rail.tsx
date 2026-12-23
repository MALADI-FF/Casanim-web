"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useT } from "../../i18n/provider";

/** Horizontally scrolling list with previous/next controls (RTL-aware). */
export function Rail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useT();
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * Math.min(360, el.clientWidth * 0.8), behavior: "smooth" });
  };
  return (
    <div className="cz-rail-wrap">
      <div className="cz-rail-nav" style={{ marginBlockEnd: 12 }}>
        <button type="button" className="cz-iconbtn" aria-label={t("home.featured.prev")} onClick={() => scroll(-1)}>
          <ArrowLeft aria-hidden className="cz-flip" />
        </button>
        <button type="button" className="cz-iconbtn" aria-label={t("home.featured.next")} onClick={() => scroll(1)}>
          <ArrowRight aria-hidden className="cz-flip" />
        </button>
      </div>
      <div className="cz-rail" ref={ref} tabIndex={0} role="region" aria-label={t("home.featured.title")}>
        {children}
      </div>
    </div>
  );
}

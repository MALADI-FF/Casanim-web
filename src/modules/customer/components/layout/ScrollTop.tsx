"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useT } from "../../i18n/provider";

export function ScrollTop() {
  const [visible, setVisible] = useState(false);
  const { t } = useT();
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!visible) return null;
  return (
    <button
      type="button"
      className="cz-totop"
      aria-label={t("nav.backToTop")}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <ArrowUp aria-hidden />
    </button>
  );
}

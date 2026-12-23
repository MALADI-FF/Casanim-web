"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { useT } from "../../i18n/provider";

/** 1–5 star picker that posts a hidden input named `name`. */
export function RatingInput({
  name,
  label,
  defaultValue = 0,
}: {
  name: string;
  label: string;
  defaultValue?: number;
}) {
  const { t } = useT();
  const [value, setValue] = useState(defaultValue);
  return (
    <div className="cz-field" role="group" aria-label={label}>
      <span className="cz-label">{label}</span>
      <div className="cz-rating-input">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            data-on={n <= value}
            aria-pressed={n === value}
            aria-label={t("reviews.rate", { n })}
            onClick={() => setValue(n)}
          >
            <Star size={30} fill={n <= value ? "currentColor" : "none"} aria-hidden />
          </button>
        ))}
      </div>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}

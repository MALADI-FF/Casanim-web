import { Star } from "lucide-react";

/** Read-only star rating. `label` is the accessible name (already translated). */
export function Stars({
  value,
  label,
  size = 16,
  showValue = true,
}: {
  value: number | null;
  label: string;
  size?: number;
  showValue?: boolean;
}) {
  const rounded = value === null ? 0 : Math.round(value);
  return (
    <span className="cz-stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={size}
          aria-hidden
          fill={i <= rounded ? "currentColor" : "none"}
          strokeWidth={i <= rounded ? 0 : 1.6}
        />
      ))}
      {showValue && value !== null && <span aria-hidden>{value.toFixed(1)}</span>}
    </span>
  );
}

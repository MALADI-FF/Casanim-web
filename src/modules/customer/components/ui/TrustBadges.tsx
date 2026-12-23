import type { BadgeId } from "../../domain/types";
import { BADGE_ICONS } from "../../lib/icons";
import type { TFunction } from "../../i18n";

export function TrustBadges({
  badges,
  t,
  limit,
}: {
  badges: BadgeId[];
  t: TFunction;
  limit?: number;
}) {
  const shown = limit ? badges.slice(0, limit) : badges;
  if (shown.length === 0) return null;
  return (
    <ul className="cz-badges" style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {shown.map((b) => {
        const Icon = BADGE_ICONS[b];
        return (
          <li key={b} className="cz-badge cz-badge--trust">
            <Icon size={14} aria-hidden /> {t(`badge.${b}`)}
          </li>
        );
      })}
    </ul>
  );
}

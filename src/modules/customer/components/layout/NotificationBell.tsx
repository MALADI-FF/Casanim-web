"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Bell } from "lucide-react";
import { formatInstant } from "@/lib/i18n/format";
import { markNotificationsReadAction } from "../../actions/reviews-support";
import type { AppNotification } from "../../domain/types";
import { useT } from "../../i18n/provider";
import { NOTIFICATION_ICONS } from "../../lib/icons";
import { notificationText } from "../../lib/notification-text";

export function NotificationBell({ items, unread }: { items: AppNotification[]; unread: number }) {
  const { t, locale } = useT();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const recent = items.slice(0, 6);

  return (
    <div className="cz-bell" ref={ref}>
      <button
        type="button"
        className="cz-iconbtn"
        aria-label={`${t("notifications.bell")}${unread ? ` (${t("notifications.unread", { n: unread })})` : ""}`}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <Bell aria-hidden />
        {unread > 0 && <span className="cz-bell__badge" aria-hidden>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="cz-bell__panel" role="region" aria-label={t("notifications.title")}>
          <div className="cz-bell__head">
            <strong>{t("notifications.title")}</strong>
            {unread > 0 && (
              <button
                type="button"
                className="cz-btn cz-btn--ghost cz-btn--sm"
                disabled={pending}
                onClick={() => startTransition(() => markNotificationsReadAction())}
              >
                {t("notifications.markAll")}
              </button>
            )}
          </div>
          {recent.length === 0 ? (
            <p className="cz-muted" style={{ padding: 20, textAlign: "center" }}>
              {t("notifications.empty")}
            </p>
          ) : (
            <ul className="cz-bell__list">
              {recent.map((n) => {
                const Icon = NOTIFICATION_ICONS[n.type];
                const text = notificationText(n, t, locale);
                const inner = (
                  <>
                    <span className="cz-notif__icon">
                      <Icon size={18} aria-hidden />
                    </span>
                    <span>
                      <span className="cz-notif__title">{text.title}</span>
                      <br />
                      <span className="cz-small">{text.body}</span>
                      <br />
                      <span className="cz-small cz-muted">{formatInstant(n.createdAt, locale)}</span>
                    </span>
                  </>
                );
                return (
                  <li key={n.id}>
                    {n.href ? (
                      <Link
                        href={n.href}
                        className="cz-notif"
                        data-unread={!n.readAt}
                        onClick={() => {
                          setOpen(false);
                          if (!n.readAt) startTransition(() => markNotificationsReadAction(n.id));
                        }}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <div className="cz-notif" data-unread={!n.readAt}>
                        {inner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div style={{ padding: 10, textAlign: "center" }}>
            <Link href="/account/notifications" className="cz-btn cz-btn--ghost cz-btn--sm" onClick={() => setOpen(false)}>
              {t("notifications.viewAll")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

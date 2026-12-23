import type { Metadata } from "next";
import Link from "next/link";
import { CheckCheck } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { formatInstant } from "@/lib/i18n/format";
import { markNotificationsReadAction } from "@/modules/customer/actions/reviews-support";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { getT } from "@/modules/customer/i18n/server";
import { NOTIFICATION_ICONS } from "@/modules/customer/lib/icons";
import { notificationText } from "@/modules/customer/lib/notification-text";

export const metadata: Metadata = { title: "Notifications" };

async function markAllRead() {
  "use server";
  await markNotificationsReadAction();
}

export default async function NotificationsPage() {
  const user = await requireCustomer("/account/notifications");
  const { t, locale } = await getT();
  const res = await safeCall(() => getRepository().listNotifications(user.id, 100));
  if (!res.ok) return <ResultError error={res.error} />;
  const unread = res.data.filter((n) => !n.readAt).length;

  return (
    <>
      <div className="cz-row cz-row--between" style={{ flexWrap: "wrap", gap: 12 }}>
        <div>
          <h1 className="cz-h1">{t("notifications.title")}</h1>
          {unread > 0 && <p className="cz-muted">{t("notifications.unread", { n: unread })}</p>}
        </div>
        {unread > 0 && (
          <form action={markAllRead}>
            <button type="submit" className="cz-btn cz-btn--outline cz-btn--sm">
              <CheckCheck size={16} aria-hidden /> {t("notifications.markAll")}
            </button>
          </form>
        )}
      </div>
      {res.data.length === 0 ? (
        <EmptyState title={t("notifications.empty")} />
      ) : (
        <div className="cz-card" style={{ padding: 0, overflow: "hidden" }}>
          {res.data.map((n) => {
            const Icon = NOTIFICATION_ICONS[n.type];
            const text = notificationText(n, t, locale);
            const inner = (
              <>
                <span className="cz-notif__icon">
                  <Icon size={18} aria-hidden />
                </span>
                <span style={{ minWidth: 0 }}>
                  <span className="cz-notif__title">{text.title}</span>
                  <br />
                  <span>{text.body}</span>
                  <br />
                  <small className="cz-muted">{formatInstant(n.createdAt, locale)}</small>
                </span>
              </>
            );
            return n.href ? (
              <Link key={n.id} href={n.href} className="cz-notif" data-unread={!n.readAt}>
                {inner}
              </Link>
            ) : (
              <div key={n.id} className="cz-notif" data-unread={!n.readAt}>
                {inner}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

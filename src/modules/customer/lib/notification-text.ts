import type { Locale } from "@/lib/i18n/config";
import { formatDate, formatMoney } from "@/lib/i18n/format";
import type { MessageKey, TFunction } from "../i18n";
import type { AppNotification } from "../domain/types";

/** Renders a notification (structured data from the backend) into localised text. */
export function notificationText(
  n: AppNotification,
  t: TFunction,
  locale: Locale,
): { title: string; body: string } {
  if (n.type === "announcement" && n.message) {
    return { title: n.message.title[locale], body: n.message.body[locale] };
  }
  const params: Record<string, string | number> = { ...n.params };
  if (typeof params.amount === "number") params.amount = formatMoney(params.amount, locale);
  if (typeof params.date === "string") params.date = formatDate(params.date, locale, "weekday");
  if (typeof params.status === "string") params.status = t(`status.booking.${params.status}` as MessageKey);
  return {
    title: t(`notif.${n.type}.title` as MessageKey),
    body: t(`notif.${n.type}.body` as MessageKey, params),
  };
}

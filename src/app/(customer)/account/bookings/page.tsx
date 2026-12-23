import type { Metadata } from "next";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth/session";
import { BookingRow } from "@/modules/customer/components/account/BookingRow";
import { EmptyState, ResultError } from "@/modules/customer/components/ui/states";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { slotInstant } from "@/modules/customer/domain/booking-rules";
import type { Booking, BookingStatus } from "@/modules/customer/domain/types";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "My bookings" };

const TABS = ["upcoming", "history", "cancelled"] as const;
type Tab = (typeof TABS)[number];

const TAB_STATUSES: Record<Tab, BookingStatus[]> = {
  upcoming: ["pending_confirmation", "confirmed", "in_progress"],
  history: ["completed", "no_show", "under_review"],
  cancelled: ["cancelled", "rejected", "expired"],
};

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = (TABS as readonly string[]).includes(sp.tab ?? "") ? (sp.tab as Tab) : "upcoming";
  const user = await requireCustomer("/account/bookings");
  const { t, locale } = await getT();

  const res = await safeCall(() => getRepository().listBookings(user.id));
  if (!res.ok) return <ResultError error={res.error} />;

  const sorted = (items: Booking[]) =>
    [...items].sort((a, b) => {
      const d = slotInstant(a.date, a.start).getTime() - slotInstant(b.date, b.start).getTime();
      return tab === "upcoming" ? d : -d;
    });
  const items = sorted(res.data.filter((b) => TAB_STATUSES[tab].includes(b.status)));

  return (
    <>
      <h1 className="cz-h1">{t("bookings.title")}</h1>
      <nav className="cz-tabs" aria-label={t("bookings.title")}>
        {TABS.map((id) => (
          <Link key={id} href={`/account/bookings?tab=${id}`} aria-current={id === tab ? "page" : undefined}>
            {t(`bookings.tab.${id}`)} ({res.data.filter((b) => TAB_STATUSES[id].includes(b.status)).length})
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <EmptyState
          title={t(`bookings.empty.${tab}`)}
          action={tab === "upcoming" ? { href: "/pitches", label: t("overview.next.find") } : undefined}
        />
      ) : (
        <div className="cz-stack">
          {items.map((b) => (
            <BookingRow key={b.reference} booking={b} locale={locale} />
          ))}
        </div>
      )}
    </>
  );
}

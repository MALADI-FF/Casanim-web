import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/data-mode";
import { BookingWizard } from "@/modules/customer/components/booking/BookingWizard";
import { ResultError } from "@/modules/customer/components/ui/states";
import { neighbourhoodName } from "@/modules/customer/config/cities";
import { BOOKING_POLICY } from "@/modules/customer/config/policy";
import { getRepository } from "@/modules/customer/data";
import { safeCall } from "@/modules/customer/data/safe";
import { isValidDate, isValidTime, todayInCasablanca } from "@/modules/customer/domain/booking-rules";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ date?: string; time?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.date) qs.set("date", sp.date);
  if (sp.time) qs.set("time", sp.time);
  // Browsing is public; booking needs a signed-in customer. Phone verification happens inside the flow.
  const user = await requireCustomer(`/pitches/${slug}/book${qs.size ? `?${qs}` : ""}`);

  const { t, locale } = await getT();
  const repo = getRepository();
  const pitchRes = await safeCall(() => repo.getPitchBySlug(slug));
  if (!pitchRes.ok) return <Shell title={t("booking.title")}><ResultError error={pitchRes.error} /></Shell>;
  const pitch = pitchRes.data;
  if (!pitch) notFound();

  const today = todayInCasablanca();
  const horizon = Math.min(BOOKING_POLICY.bookingHorizonDays, pitch.bookingRules.maxAdvanceDays + 1);
  const [availability, feeRes, reliability] = await Promise.all([
    safeCall(() => repo.getAvailability(pitch.id, today, horizon)),
    safeCall(() => repo.getFeeConfig()),
    safeCall(() => repo.getReliability(user.id)),
  ]);

  if (!availability.ok) return <Shell title={t("booking.title")}><ResultError error={availability.error} /></Shell>;
  if (!feeRes.ok) return <Shell title={t("booking.title")}><ResultError error={feeRes.error} /></Shell>;
  // If the reliability state cannot be read we cannot promise the customer may book: show the error.
  if (!reliability.ok) return <Shell title={t("booking.title")}><ResultError error={reliability.error} /></Shell>;

  if (reliability.data.bookingRestricted) {
    return (
      <Shell title={t("booking.title")}>
        <div className="cz-card cz-state" role="alert">
          <span className="cz-state__icon">
            <Ban aria-hidden />
          </span>
          <h2>{t("booking.restricted.title")}</h2>
          <p>{t("booking.restricted.body")}</p>
          <Link href="/account/penalties" className="cz-btn">
            {t("booking.restricted.cta")}
          </Link>
        </div>
      </Shell>
    );
  }

  const days = availability.data;
  const requestedDate = isValidDate(sp.date) && days.some((d) => d.date === sp.date) ? sp.date : null;
  const initialDate =
    requestedDate ?? days.find((d) => d.slots.some((s) => s.status === "available"))?.date ?? days[0]?.date ?? today;
  const initialStart =
    isValidTime(sp.time) &&
    days.find((d) => d.date === initialDate)?.slots.some((s) => s.start === sp.time && s.status === "available")
      ? sp.time
      : null;

  return (
    <Shell title={t("booking.title")}>
      <BookingWizard
        pitch={{
          id: pitch.id,
          slug: pitch.slug,
          name: pitch.name,
          facilityName: pitch.facility.name,
          address: pitch.facility.address,
          neighbourhood: neighbourhoodName(pitch.facility.cityId, pitch.facility.neighbourhoodId, locale),
          image: pitch.images[0],
          pricePerHour: pitch.pricePerHour,
        }}
        days={days}
        initialDate={initialDate}
        initialStart={initialStart}
        fee={feeRes.data}
        user={{ phone: user.phone, phoneVerified: user.phoneVerified }}
        demoHint={isDemoMode()}
      />
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="cz-container" style={{ paddingBlock: "32px 64px" }}>
      <h1 className="cz-h1" style={{ marginBlockEnd: 20 }}>
        {title}
      </h1>
      {children}
    </div>
  );
}

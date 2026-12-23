"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Hourglass } from "lucide-react";
import { useT } from "../../i18n/provider";

/** Pay-at-facility: shows how long the partner has left to confirm, then refreshes the page. */
export function ConfirmCountdown({ confirmBy }: { confirmBy: string }) {
  const { t } = useT();
  const router = useRouter();
  const deadline = new Date(confirmBy).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  const left = now === null ? null : deadline - now;
  useEffect(() => {
    if (left !== null && left <= 0) router.refresh();
  }, [left, router]);

  if (left === null) return null;
  return (
    <p className="cz-notice cz-notice--warning" role="status">
      <Hourglass size={18} aria-hidden />
      {left > 0 ? t("booking.deadline.left", { min: Math.max(1, Math.ceil(left / 60_000)) }) : t("booking.deadline.passed")}
    </p>
  );
}

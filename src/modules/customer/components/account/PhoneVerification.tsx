"use client";

import { useState } from "react";
import { BadgeCheck } from "lucide-react";
import { sendPhoneOtpAction, verifyPhoneOtpAction } from "../../actions/auth";
import { useT } from "../../i18n/provider";
import { ActionForm, SubmitButton } from "../ui/ActionForm";

/**
 * Phone verification via Supabase Auth (SMS OTP). Used in the booking flow and in the profile.
 * `demoHint` is only passed in development demo mode.
 */
export function PhoneVerification({
  phone,
  verified,
  demoHint = false,
  onVerified,
}: {
  phone: string | null;
  verified: boolean;
  demoHint?: boolean;
  onVerified?: (phone: string) => void;
}) {
  const { t } = useT();
  const [editing, setEditing] = useState(!verified);
  const [pendingPhone, setPendingPhone] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(verified ? phone : null);

  if (done && !editing) {
    return (
      <div className="cz-stack cz-stack--sm">
        <p className="cz-notice cz-notice--success" role="status">
          <BadgeCheck size={18} aria-hidden />
          <span>
            {t("booking.phone.verified", { phone: "" })}
            <bdi dir="ltr">{done}</bdi>
          </span>
        </p>
        <button type="button" className="cz-btn cz-btn--ghost cz-btn--sm" onClick={() => { setEditing(true); setPendingPhone(null); }}>
          {t("profile.phone.change")}
        </button>
      </div>
    );
  }

  return (
    <div className="cz-stack">
      {!pendingPhone ? (
        <ActionForm
          action={sendPhoneOtpAction}
          onDone={(s) => {
            if (s.status === "success" && typeof s.data?.phone === "string") setPendingPhone(s.data.phone);
          }}
        >
          <label className="cz-field">
            <span className="cz-label">{t("profile.phone.new")}</span>
            <input
              className="cz-input"
              type="tel"
              name="phone"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              required
              placeholder={t("profile.phone.placeholder")}
              defaultValue={phone ?? ""}
            />
          </label>
          <SubmitButton className="cz-btn">{t("profile.phone.send")}</SubmitButton>
        </ActionForm>
      ) : (
        <ActionForm
          action={verifyPhoneOtpAction}
          onDone={() => {
            setDone(pendingPhone);
            setEditing(false);
            onVerified?.(pendingPhone);
          }}
        >
          <p className="cz-notice cz-notice--info" role="status">
            {t("profile.phone.sent")} <bdi dir="ltr">{pendingPhone}</bdi>
          </p>
          <input type="hidden" name="phone" value={pendingPhone} />
          <label className="cz-field">
            <span className="cz-label">{t("profile.phone.code")}</span>
            <input
              className="cz-input"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              dir="ltr"
              required
            />
          </label>
          {demoHint && <p className="cz-small cz-muted">{t("profile.phone.demoHint")}</p>}
          <div className="cz-row" style={{ gap: 10, flexWrap: "wrap" }}>
            <SubmitButton className="cz-btn">{t("profile.phone.verify")}</SubmitButton>
            <button type="button" className="cz-btn cz-btn--ghost" onClick={() => setPendingPhone(null)}>
              {t("profile.phone.change")}
            </button>
          </div>
        </ActionForm>
      )}
    </div>
  );
}

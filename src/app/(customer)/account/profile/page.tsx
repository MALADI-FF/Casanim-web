import type { Metadata } from "next";
import { requireCustomer } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/data-mode";
import { LOCALE_META } from "@/lib/i18n/config";
import { updateProfileAction } from "@/modules/customer/actions/auth";
import { PhoneVerification } from "@/modules/customer/components/account/PhoneVerification";
import { LanguageSwitcher } from "@/modules/customer/components/layout/LanguageSwitcher";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireCustomer("/account/profile");
  const { t, locale } = await getT();

  return (
    <>
      <h1 className="cz-h1">{t("profile.title")}</h1>

      <section className="cz-card cz-stack">
        <ActionForm action={updateProfileAction}>
          <label className="cz-field">
            <span className="cz-label">{t("profile.name")}</span>
            <input
              className="cz-input"
              name="fullName"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              defaultValue={user.fullName}
            />
          </label>
          <label className="cz-field">
            <span className="cz-label">{t("profile.email")}</span>
            <input className="cz-input" type="email" value={user.email ?? ""} readOnly dir="ltr" />
          </label>
          <SubmitButton className="cz-btn">{t("action.save")}</SubmitButton>
        </ActionForm>
      </section>

      <section className="cz-card cz-stack" aria-labelledby="phone-title">
        <h2 className="cz-h3" id="phone-title">
          {t("profile.phone.title")}
        </h2>
        {!user.phone && <p className="cz-muted">{t("profile.phone.none")}</p>}
        <PhoneVerification phone={user.phone} verified={user.phoneVerified && Boolean(user.phone)} demoHint={isDemoMode()} />
      </section>

      <section className="cz-card cz-stack">
        <h2 className="cz-h3">{t("profile.language")}</h2>
        <p>{LOCALE_META[locale].nativeName}</p>
        <div>
          <LanguageSwitcher current={locale} label={t("profile.language")} />
        </div>
      </section>
    </>
  );
}

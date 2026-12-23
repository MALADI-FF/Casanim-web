import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/types";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { registerAction } from "@/modules/customer/actions/auth";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Create account" };

/** Public registration creates customers only. Partner accounts are activated by CASANIM. */
export default async function RegisterPage() {
  const existing = await getSessionUser();
  if (existing) redirect(homeForRole(existing.role));

  const { t } = await getT();
  const available = !isDemoMode() && hasSupabaseEnv();

  return (
    <div className="cz-container">
      <div className="cz-auth">
        <div className="cz-card cz-stack">
          <header>
            <h1 className="cz-h2">{t("auth.register.title")}</h1>
            <p className="cz-muted">{t("auth.register.sub")}</p>
          </header>
          {available ? (
            <ActionForm action={registerAction}>
              <label className="cz-field">
                <span className="cz-label">{t("auth.fullName")}</span>
                <input className="cz-input" name="fullName" autoComplete="name" required minLength={2} maxLength={80} />
              </label>
              <label className="cz-field">
                <span className="cz-label">{t("auth.email")}</span>
                <input className="cz-input" type="email" name="email" autoComplete="email" required dir="ltr" />
              </label>
              <label className="cz-field">
                <span className="cz-label">{t("auth.password")}</span>
                <input className="cz-input" type="password" name="password" autoComplete="new-password" minLength={8} required />
                <span className="cz-small cz-muted">{t("auth.passwordHint")}</span>
              </label>
              <SubmitButton className="cz-btn cz-btn--lg cz-btn--block">{t("auth.registerBtn")}</SubmitButton>
            </ActionForm>
          ) : (
            <p className="cz-notice cz-notice--warning" role="alert">
              {isDemoMode() ? t("state.notConnected.body") : t("auth.notConfigured")}
            </p>
          )}
          <p className="cz-small">
            {t("auth.haveAccount")}{" "}
            <Link className="cz-link" href="/login">
              {t("auth.signInBtn")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { requireCustomer } from "@/lib/auth/session";
import { isDemoMode } from "@/lib/config/data-mode";
import { changePasswordAction, logoutAction, signOutOthersAction } from "@/modules/customer/actions/auth";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Security" };

export default async function SecurityPage() {
  await requireCustomer("/account/security");
  const { t } = await getT();
  const demo = isDemoMode();

  return (
    <>
      <h1 className="cz-h1">{t("security.title")}</h1>

      <section className="cz-card cz-stack" aria-labelledby="pw">
        <h2 className="cz-h3" id="pw">
          {t("security.password.title")}
        </h2>
        {demo ? (
          <p className="cz-notice cz-notice--info">{t("security.password.demo")}</p>
        ) : (
          <ActionForm action={changePasswordAction} resetOnSuccess>
            <label className="cz-field">
              <span className="cz-label">{t("security.password.new")}</span>
              <input className="cz-input" type="password" name="password" autoComplete="new-password" minLength={8} required />
            </label>
            <label className="cz-field">
              <span className="cz-label">{t("security.password.confirm")}</span>
              <input className="cz-input" type="password" name="confirm" autoComplete="new-password" minLength={8} required />
            </label>
            <SubmitButton className="cz-btn">{t("action.save")}</SubmitButton>
          </ActionForm>
        )}
      </section>

      <section className="cz-card cz-stack" aria-labelledby="sessions">
        <h2 className="cz-h3" id="sessions">
          {t("security.sessions.title")}
        </h2>
        <p className="cz-muted">{t("security.sessions.body")}</p>
        {demo ? (
          <p className="cz-notice cz-notice--info">{t("security.password.demo")}</p>
        ) : (
          <ActionForm action={signOutOthersAction}>
            <SubmitButton className="cz-btn cz-btn--outline">{t("security.sessions.btn")}</SubmitButton>
          </ActionForm>
        )}
      </section>

      <section className="cz-card">
        <form action={logoutAction}>
          <button type="submit" className="cz-btn cz-btn--ghost">
            <LogOut size={18} aria-hidden /> {t("security.signout")}
          </button>
        </form>
      </section>
    </>
  );
}

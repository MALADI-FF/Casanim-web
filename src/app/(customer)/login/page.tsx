import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DEMO_USERS } from "@/lib/auth/demo-users";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRole, safeNext } from "@/lib/auth/types";
import { hasSupabaseEnv, isDemoMode } from "@/lib/config/data-mode";
import { demoLoginAction, loginAction } from "@/modules/customer/actions/auth";
import { ActionForm, SubmitButton } from "@/modules/customer/components/ui/ActionForm";
import { getT } from "@/modules/customer/i18n/server";

export const metadata: Metadata = { title: "Sign in" };

/** Shared login for customers, partners and admins. Role decides where the user lands afterwards. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const existing = await getSessionUser();
  if (existing) redirect(existing.role === "customer" ? next : homeForRole(existing.role));

  const { t } = await getT();
  const demo = isDemoMode();
  const configured = hasSupabaseEnv();

  return (
    <div className="cz-container">
      <div className="cz-auth cz-stack">
        <div className="cz-card cz-stack">
          <header>
            <h1 className="cz-h2">{t("auth.login.title")}</h1>
            <p className="cz-muted">{t("auth.login.sub")}</p>
          </header>
          {sp.error === "callback" && <p className="cz-notice cz-notice--danger" role="alert">{t("auth.callbackError")}</p>}

          {demo ? (
            <div className="cz-stack">
              <h2 className="cz-h3">{t("auth.demo.title")}</h2>
              <p className="cz-small cz-muted">{t("auth.demo.sub")}</p>
              {DEMO_USERS.map((u) => (
                <form key={u.id} action={demoLoginAction} className="cz-stack cz-stack--sm">
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="next" value={next} />
                  <button type="submit" className="cz-btn cz-btn--outline cz-btn--block">
                    {t("auth.demo.signIn", { name: u.fullName })}
                  </button>
                  <p className="cz-small cz-muted">{u.description}</p>
                </form>
              ))}
            </div>
          ) : configured ? (
            <ActionForm action={loginAction}>
              <input type="hidden" name="next" value={next} />
              <label className="cz-field">
                <span className="cz-label">{t("auth.email")}</span>
                <input className="cz-input" type="email" name="email" autoComplete="email" required dir="ltr" />
              </label>
              <label className="cz-field">
                <span className="cz-label">{t("auth.password")}</span>
                <input className="cz-input" type="password" name="password" autoComplete="current-password" required />
              </label>
              <SubmitButton className="cz-btn cz-btn--lg cz-btn--block">{t("auth.signInBtn")}</SubmitButton>
            </ActionForm>
          ) : (
            <p className="cz-notice cz-notice--warning" role="alert">
              {t("auth.notConfigured")}
            </p>
          )}

          {!demo && (
            <p className="cz-small">
              {t("auth.noAccount")}{" "}
              <Link className="cz-link" href={`/register${sp.next ? `?next=${encodeURIComponent(next)}` : ""}`}>
                {t("auth.registerBtn")}
              </Link>
            </p>
          )}
          <p className="cz-small cz-muted">{t("auth.partnerNote")}</p>
        </div>
      </div>
    </div>
  );
}

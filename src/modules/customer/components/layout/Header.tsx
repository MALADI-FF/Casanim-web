import Link from "next/link";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRole } from "@/lib/auth/types";
import { logoutAction } from "../../actions/auth";
import { getRepository } from "../../data";
import type { AppNotification } from "../../domain/types";
import { getT } from "../../i18n/server";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";
import { MainNav, MobileNav, type NavItem } from "./MainNav";
import { NotificationBell } from "./NotificationBell";

async function loadNotifications(userId: string): Promise<AppNotification[]> {
  try {
    const result = await getRepository().listNotifications(userId, 30);
    return result.ok ? result.data : [];
  } catch {
    return [];
  }
}

export async function Header() {
  const { t, locale } = await getT();
  const user = await getSessionUser();
  const isCustomer = user?.role === "customer";
  const notifications = isCustomer && user ? await loadNotifications(user.id) : [];
  const unread = notifications.filter((n) => !n.readAt).length;

  const items: NavItem[] = [
    { href: "/", label: t("nav.home") },
    { href: "/pitches", label: t("nav.pitches") },
    { href: "/account/bookings", label: t("nav.bookings") },
    { href: "/#how", label: t("nav.howItWorks") },
    { href: "/support", label: t("nav.support") },
  ];

  return (
    <header className="cz-header">
      <div className="cz-container cz-header__inner">
        <Logo label="CASANIM" />
        <MainNav items={items} label={t("nav.main")} />
        <div className="cz-header__actions">
          <LanguageSwitcher current={locale} label={t("lang.label")} />
          {isCustomer && <NotificationBell items={notifications} unread={unread} />}
          {user ? (
            <>
              <Link href={homeForRole(user.role)} className="cz-btn cz-btn--outline cz-btn--sm cz-hide-mobile">
                {t("nav.account")}
              </Link>
              <form action={logoutAction} className="cz-hide-mobile">
                <button type="submit" className="cz-btn cz-btn--ghost cz-btn--sm">
                  {t("nav.signOut")}
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="cz-btn cz-btn--outline cz-btn--sm cz-hide-mobile">
                {t("nav.signIn")}
              </Link>
            </>
          )}
          <MobileNav
            items={items}
            footer={
              user
                ? [{ href: homeForRole(user.role), label: t("nav.account") }]
                : [
                    { href: "/login", label: t("nav.signIn") },
                    { href: "/register", label: t("nav.register") },
                  ]
            }
            extra={
              user ? (
                <form action={logoutAction}>
                  <button type="submit" className="cz-link">
                    {t("nav.signOut")}
                  </button>
                </form>
              ) : null
            }
          />
        </div>
      </div>
    </header>
  );
}

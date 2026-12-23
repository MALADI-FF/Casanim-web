"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { useT } from "../../i18n/provider";

export interface NavItem {
  href: string;
  label: string;
}

function isActive(pathname: string, href: string): boolean {
  if (href.includes("#")) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function MainNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav className="cz-nav" aria-label={label}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? "page" : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** Mobile navigation drawer. Auth links are passed in so the signed-in state stays server-rendered. */
export function MobileNav({
  items,
  footer,
  extra,
}: {
  items: NavItem[];
  footer: NavItem[];
  /** Server-rendered extras (e.g. the sign-out form). */
  extra?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useT();
  return (
    <>
      <button
        type="button"
        className="cz-iconbtn cz-burger"
        aria-label={t("nav.openMenu")}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden />
      </button>
      {open && (
        <div className="cz-drawer" role="dialog" aria-modal="true" aria-label={t("nav.main")} onClick={() => setOpen(false)}>
          <div className="cz-drawer__panel" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="cz-iconbtn" aria-label={t("nav.closeMenu")} onClick={() => setOpen(false)}>
              <X aria-hidden />
            </button>
            {items.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <hr className="cz-divider" />
            {footer.map((f) => (
              <Link key={f.href} href={f.href} onClick={() => setOpen(false)}>
                {f.label}
              </Link>
            ))}
            {extra}
          </div>
        </div>
      )}
    </>
  );
}

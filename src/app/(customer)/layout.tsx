import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/hanken-grotesk";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "@/modules/customer/styles/customer.css";
import { RootShell } from "@/modules/customer/components/layout/RootShell";
import { SITE } from "@/modules/customer/config/site";
import { getT } from "@/modules/customer/i18n/server";

/*
 * The customer module owns this route group's root layout. Other modules (admin, partner) provide their
 * own route-group root layouts, so nothing here collides with them when the apps are merged.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    metadataBase: new URL(SITE.url),
    title: { default: `CASANIM · ${t("brand.tagline")}`, template: "%s · CASANIM" },
    description: t("home.hero.sub"),
    applicationName: "CASANIM",
    icons: { icon: "/favicon.svg" },
  };
}

export const viewport: Viewport = { themeColor: "#1b4721", width: "device-width", initialScale: 1 };

export default function CustomerRootLayout({ children }: { children: ReactNode }) {
  return <RootShell>{children}</RootShell>;
}

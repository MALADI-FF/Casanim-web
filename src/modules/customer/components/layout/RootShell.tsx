import type { ReactNode } from "react";
import { LOCALE_META } from "@/lib/i18n/config";
import { isDemoMode } from "@/lib/config/data-mode";
import { dictionaryFor } from "../../i18n";
import { I18nProvider } from "../../i18n/provider";
import { getT } from "../../i18n/server";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { ScrollTop } from "./ScrollTop";

/**
 * Root document for every customer-facing route. The `dir` attribute is what drives the real RTL
 * mirroring for Arabic (all CSS uses logical properties).
 */
export async function RootShell({ children }: { children: ReactNode }) {
  const { locale, t } = await getT();
  return (
    <html lang={locale} dir={LOCALE_META[locale].dir}>
      <body className="cz-body">
        <I18nProvider locale={locale} messages={dictionaryFor(locale)}>
          <a className="cz-skip" href="#main">
            {t("nav.skip")}
          </a>
          {isDemoMode() && (
            <div className="cz-demo-banner" role="note">
              {t("demo.banner")}
            </div>
          )}
          <Header />
          <main id="main" className="cz-main">
            {children}
          </main>
          <Footer />
          <ScrollTop />
        </I18nProvider>
      </body>
    </html>
  );
}

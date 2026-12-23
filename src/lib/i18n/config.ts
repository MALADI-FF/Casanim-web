/**
 * Shared locale configuration (Arabic, French, English).
 * Locale is stored in a cookie so it works with server components and without
 * locale-prefixed URLs (the shared routes are `/`, `/account`, `/partner`, `/admin`...).
 */
export const LOCALES = ["fr", "ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "fr";
export const LOCALE_COOKIE = "casanim_locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const LOCALE_META: Record<
  Locale,
  { nativeName: string; dir: "ltr" | "rtl"; intl: string; short: string }
> = {
  fr: { nativeName: "Français", dir: "ltr", intl: "fr-MA", short: "FR" },
  ar: { nativeName: "العربية", dir: "rtl", intl: "ar-MA-u-nu-latn", short: "ع" },
  en: { nativeName: "English", dir: "ltr", intl: "en-GB", short: "EN" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Picks the best supported locale from an Accept-Language header. */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale {
  if (!acceptLanguage) return DEFAULT_LOCALE;
  const wanted = acceptLanguage
    .split(",")
    .map((part) => {
      const [tag = "", q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0] ?? "", q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const { lang } of wanted) {
    if (isLocale(lang)) return lang;
  }
  return DEFAULT_LOCALE;
}

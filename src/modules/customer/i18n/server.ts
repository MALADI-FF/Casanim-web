import "server-only";
import { cache } from "react";
import { getLocale } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n/config";
import { createT, dictionaryFor, type TFunction } from ".";

/** Server-side translator for the current request's locale. */
export const getT = cache(async (): Promise<{ locale: Locale; t: TFunction }> => {
  const locale = await getLocale();
  return { locale, t: createT(dictionaryFor(locale)) };
});

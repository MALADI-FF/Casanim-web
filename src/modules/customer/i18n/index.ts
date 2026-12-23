import { LOCALES, type Locale } from "@/lib/i18n/config";
import { account } from "./catalogs/account";
import { booking } from "./catalogs/booking";
import { common } from "./catalogs/common";
import { home } from "./catalogs/home";
import { pitches } from "./catalogs/pitches";
import { support } from "./catalogs/support";

const catalog = { ...common, ...home, ...pitches, ...booking, ...account, ...support };

export type MessageKey = keyof typeof catalog;
export type Messages = Record<MessageKey, string>;
export type TFunction = (key: MessageKey, vars?: Record<string, string | number>) => string;

const cache = new Map<Locale, Messages>();

/** Flat dictionary for one locale. Passed to the client provider. */
export function dictionaryFor(locale: Locale): Messages {
  let dict = cache.get(locale);
  if (!dict) {
    dict = Object.fromEntries(
      (Object.keys(catalog) as MessageKey[]).map((k) => [k, catalog[k][locale]]),
    ) as Messages;
    cache.set(locale, dict);
  }
  return dict;
}

export function createT(messages: Messages): TFunction {
  return (key, vars) => {
    const template = messages[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`));
  };
}

export const SUPPORTED_LOCALES = LOCALES;

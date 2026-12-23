import type { Locale } from "@/lib/i18n/config";

/** One message in every supported language. A missing language is a compile error. */
export type Entry = Record<Locale, string>;

export function defineMessages<const T extends Record<string, Entry>>(messages: T): T {
  return messages;
}

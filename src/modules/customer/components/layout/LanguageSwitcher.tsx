import { Check, Globe } from "lucide-react";
import { LOCALES, LOCALE_META, type Locale } from "@/lib/i18n/config";
import { setLocaleAction } from "../../actions/locale";

/** No-JS friendly language switcher: each option is a tiny form posting to a server action. */
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  return (
    <details className="cz-lang">
      <summary aria-label={label}>
        <Globe size={18} aria-hidden /> {LOCALE_META[current].short}
      </summary>
      <div className="cz-menu" role="menu">
        {LOCALES.map((l) => (
          <form key={l} action={setLocaleAction}>
            <input type="hidden" name="locale" value={l} />
            <button type="submit" role="menuitem" aria-current={l === current} lang={l} dir={LOCALE_META[l].dir}>
              {LOCALE_META[l].nativeName}
              {l === current && <Check size={16} aria-hidden />}
            </button>
          </form>
        ))}
      </div>
    </details>
  );
}

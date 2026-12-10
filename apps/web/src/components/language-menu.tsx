import Link from 'next/link';

import { getDictionary, LOCALE_NAMES, LOCALES, type Locale } from '@/app/[lang]/dictionaries';

/** This page in another language: `path` is the page without the language ("u/carla", "privacy"). */
export const inLanguage = (locale: Locale, path = '') => (path ? `/${locale}/${path}` : `/${locale}`);

/**
 * The language switch in the masthead: a native <details>, so it works without JavaScript. Each
 * language is named in its own words.
 */
export function LanguageMenu({ lang, path = '' }: { lang: Locale; path?: string }) {
  const t = getDictionary(lang);
  return (
    <details className="language-menu">
      <summary aria-label={`${t.nav.language} (${LOCALE_NAMES[lang]})`}>
        <svg viewBox="0 0 16 16" aria-hidden className="language-menu__globe">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M1.5 8h13M8 1.5c2 2 2.8 4.2 2.8 6.5S10 12.5 8 14.5M8 1.5C6 3.5 5.2 5.7 5.2 8s.8 4.5 2.8 6.5" />
        </svg>
        <span className="language-menu__name">{LOCALE_NAMES[lang]}</span>
        <span className="language-menu__code" aria-hidden>
          {lang.toUpperCase()}
        </span>
      </summary>
      <ul>
        {LOCALES.map((l) => (
          <li key={l}>
            <Link href={inLanguage(l, path)} hrefLang={l} lang={l} aria-current={l === lang ? 'page' : undefined}>
              {LOCALE_NAMES[l]}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}

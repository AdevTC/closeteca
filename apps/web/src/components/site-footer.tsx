import Link from 'next/link';

import { getDictionary, LOCALE_NAMES, LOCALES, type Locale } from '@/app/[lang]/dictionaries';

import { inLanguage } from './language-menu';

/**
 * The same footer everywhere: the legal pages the stores and the law ask for, and every language.
 * `path` is this page without the language ("u/carla", "privacy"), so a switch keeps you on it.
 */
export function SiteFooter({ lang, path = '' }: { lang: Locale; path?: string }) {
  const t = getDictionary(lang);
  return (
    <footer className="footer">
      <span>© 2026 {t.footer.rights}</span>
      <nav className="footer__links" aria-label={t.footer.rights}>
        <Link href={`/${lang}/privacy`}>{t.footer.privacy}</Link>
        <Link href={`/${lang}/terms`}>{t.footer.terms}</Link>
        <Link href={`/${lang}/delete-account`}>{t.footer.deleteAccount}</Link>
      </nav>
      <nav className="footer__languages" aria-label={t.nav.language}>
        {LOCALES.map((l) => (
          <Link key={l} href={inLanguage(l, path)} hrefLang={l} lang={l} aria-current={l === lang ? 'page' : undefined}>
            {LOCALE_NAMES[l]}
          </Link>
        ))}
      </nav>
    </footer>
  );
}

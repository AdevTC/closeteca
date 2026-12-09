import Link from 'next/link';

import { getDictionary, type Locale } from '@/app/[lang]/dictionaries';

/**
 * The same footer everywhere: the legal pages the stores and the law ask for, and the language.
 * `path` is this page without the language ("u/carla", "privacy"), so the switch keeps you on it.
 */
export function SiteFooter({ lang, path = '' }: { lang: Locale; path?: string }) {
  const t = getDictionary(lang);
  const other: Locale = lang === 'es' ? 'en' : 'es';
  return (
    <footer className="footer">
      <span>© 2026 {t.footer.rights}</span>
      <nav className="footer__links" aria-label={t.footer.rights}>
        <Link href={`/${lang}/privacy`}>{t.footer.privacy}</Link>
        <Link href={`/${lang}/terms`}>{t.footer.terms}</Link>
        <Link href={`/${lang}/delete-account`}>{t.footer.deleteAccount}</Link>
        <Link href={path ? `/${other}/${path}` : `/${other}`} hrefLang={other} lang={other}>
          {t.nav.otherLanguage}
        </Link>
      </nav>
    </footer>
  );
}

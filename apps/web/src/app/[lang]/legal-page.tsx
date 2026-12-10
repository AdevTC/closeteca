import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { LanguageMenu } from '@/components/language-menu';
import { SiteFooter } from '@/components/site-footer';
import { Wordmark } from '@/components/wordmark';
import { LEGAL } from '@/lib/legal';

import { getDictionary, hasLocale, legalLocale, LOCALE_TAGS, type Locale } from './dictionaries';
import { legalDoc, type LegalKind } from './legal-content';

/** Where each document lives, the same in every language: /es/privacy, /fr/privacy… */
export const LEGAL_PATHS: Record<LegalKind, string> = { privacy: 'privacy', terms: 'terms', deleteAccount: 'delete-account' };

export function legalMetadata(kind: LegalKind, lang: string): Metadata {
  if (!hasLocale(lang)) return {};
  const doc = legalDoc(kind, legalLocale(lang), LEGAL);
  const path = (l: Locale) => `/${l}/${LEGAL_PATHS[kind]}`;
  return {
    title: doc.title.includes('Closeteca') ? doc.title : `${doc.title} · Closeteca`,
    description: doc.description,
    // The text exists in Spanish and English: the other languages show the English one.
    alternates: { canonical: path(legalLocale(lang)), languages: { es: path('es'), en: path('en') } },
  };
}

export function LegalPage({ kind, lang }: { kind: LegalKind; lang: string }) {
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const docLang = legalLocale(lang);
  const doc = legalDoc(kind, docLang, LEGAL);
  const updated = new Intl.DateTimeFormat(LOCALE_TAGS[lang], { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${LEGAL.updated}T12:00:00Z`));

  return (
    <>
      <header className="masthead">
        <Wordmark href={`/${lang}`} />
        <nav className="masthead__nav">
          <LanguageMenu lang={lang} path={LEGAL_PATHS[kind]} />
        </nav>
      </header>

      <main className="legal">
        {docLang !== lang ? (
          <p className="legal__note" role="note">
            {t.legal.onlyIn}
          </p>
        ) : null}
        <h1 className="legal__title" lang={docLang}>
          {doc.title}
        </h1>
        <p className="legal__updated">{t.legal.updated(updated)}</p>
        {LEGAL.draft ? (
          <p className="legal__draft" role="note">
            {t.legal.draft}
          </p>
        ) : null}
        {doc.sections.map((section) => (
          <section key={section.heading} className="legal__section" lang={docLang}>
            <h2>{section.heading}</h2>
            {section.blocks.map((block, i) =>
              typeof block === 'string' ? (
                <p key={i}>{block}</p>
              ) : (
                <ul key={i}>
                  {block.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
        <p>
          <Link href={`/${lang}`}>{t.legal.back}</Link>
        </p>
      </main>

      <SiteFooter lang={lang} path={LEGAL_PATHS[kind]} />
    </>
  );
}

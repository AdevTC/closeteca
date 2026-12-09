import { en as enLabels, es as esLabels, publicStyles, type PublicGarment, type PublicProfile } from '@vaultrobe/core';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Garment } from '@/components/garment';
import { QrTag } from '@/components/qr-tag';
import { StoreButtons } from '@/components/store-buttons';
import { Wordmark } from '@/components/wordmark';
import { getPublicProfile, prerenderHandles } from '@/lib/profiles';

import { getDictionary, hasLocale, type Dictionary, type Locale } from '../../dictionaries';

type Params = PageProps<'/[lang]/u/[handle]'>['params'];

export function generateStaticParams() {
  return prerenderHandles().map((handle) => ({ handle }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/u/[handle]'>): Promise<Metadata> {
  const { lang, handle } = await params;
  if (!hasLocale(lang)) return {};
  const profile = await getPublicProfile(handle);
  if (!profile) return { robots: { index: false } };
  const t = getDictionary(lang).profile;
  const title = t.metaTitle(profile.name, profile.handle);
  const description = profile.isPrivate ? t.metaPrivate(profile.name) : t.metaPublic(profile.name, profile.garments.length);
  const path = (l: Locale) => `/${l}/u/${profile.handle}`;
  return {
    title,
    description,
    alternates: { canonical: path(lang), languages: { es: path('es'), en: path('en') } },
    openGraph: { title, description, type: 'profile', username: profile.handle, siteName: 'Vaultrobe', url: path(lang), locale: lang === 'es' ? 'es_ES' : 'en_GB' },
    twitter: { card: 'summary_large_image', title, description },
    robots: profile.isPrivate ? { index: false } : undefined,
  };
}

/** vaultrobe.app/u/<handle>: someone's public pieces on a rail, with where to buy them. */
export default function PublicProfilePage({ params }: PageProps<'/[lang]/u/[handle]'>) {
  return (
    <Suspense fallback={<div className="person-skeleton" aria-busy />}>
      <Profile params={params} />
    </Suspense>
  );
}

async function Profile({ params }: { params: Params }) {
  const { lang, handle } = await params;
  if (!hasLocale(lang)) notFound();
  const profile = await getPublicProfile(handle);
  if (!profile) notFound();
  const t = getDictionary(lang);
  const other: Locale = lang === 'es' ? 'en' : 'es';

  return (
    <>
      <header className="masthead">
        <Wordmark href={`/${lang}`} />
        <nav className="masthead__nav">
          <Link href={`/${other}/u/${profile.handle}`} hrefLang={other} lang={other}>
            {t.nav.otherLanguage}
          </Link>
        </nav>
      </header>

      <main>
        <section className="person">
          <span className="person__avatar" style={{ '--hue': profile.avatarHue } as React.CSSProperties} aria-hidden>
            {[...profile.name][0]?.toUpperCase()}
          </span>
          <div>
            <h1 className="person__name">{profile.name}</h1>
            <p className="person__meta">
              <span className="person__handle">@{profile.handle}</span>
              {profile.isPrivate ? null : <StyleLine lang={lang} profile={profile} />}
            </p>
          </div>
        </section>

        <div className="selvedge" aria-hidden />

        {profile.isPrivate ? (
          <Notice title={t.profile.privateTitle} body={t.profile.privateBody(profile.name)} locked />
        ) : profile.garments.length === 0 ? (
          <Notice title={t.profile.emptyTitle} body={t.profile.emptyBody(profile.name)} />
        ) : (
          <section className="closet" aria-labelledby="closet-count">
            <h2 id="closet-count" className="closet__count">
              {t.profile.pieces(profile.garments.length)}
            </h2>
            <ul className="rail" aria-label={t.profile.rail}>
              {profile.garments.map((g) => (
                <RailItem key={g.id} garment={g} t={t} />
              ))}
            </ul>
          </section>
        )}

        <section id="download" className="closing">
          <div>
            <h2 className="closing__title">{t.profile.followTitle(profile.name)}</h2>
            <p className="only-desktop">{t.profile.followBody}</p>
            <div className="only-mobile closing__mobile">
              <p>{t.profile.followMobile}</p>
              <StoreButtons labels={t.stores} soon={t.tag.soon} />
            </div>
          </div>
          <QrTag scanLabel={t.tag.scan} platforms={t.tag.platforms} className="only-desktop" />
        </section>
      </main>

      <footer className="footer">
        <span>© 2026 {t.footer.rights}</span>
        <Link href={`/${other}/u/${profile.handle}`} hrefLang={other} lang={other}>
          {t.nav.otherLanguage}
        </Link>
      </footer>
    </>
  );
}

/** "Classic, workwear and minimal": the styles that show up most. */
function StyleLine({ lang, profile }: { lang: Locale; profile: PublicProfile }) {
  const labels = lang === 'es' ? esLabels : enLabels;
  const styles = publicStyles(profile.garments).map((s, i) => (i === 0 ? labels.style[s] : labels.style[s].toLowerCase()));
  if (styles.length === 0) return null;
  return <span>{new Intl.ListFormat(lang, { type: 'conjunction' }).format(styles)}</span>;
}

function RailItem({ garment: g, t }: { garment: PublicGarment; t: Dictionary }) {
  const [main, second] = g.colors;
  const store = g.store ?? g.brand;
  return (
    <li className="rail__item">
      <svg className="rail__hanger" viewBox="0 0 64 30" aria-hidden>
        <path d="M32 12V9.5a3.6 3.6 0 1 0-3.6-3.6" />
        <path d="M32 12 4 27h56z" />
      </svg>
      <Garment category={g.category} color={main!.hex} second={second?.hex} pattern={g.pattern} className="rail__garment" />
      <div className="rail__tag">
        <strong>{g.name}</strong>
        {g.brand ? <span>{g.brand}</span> : null}
        {g.url ? (
          <a href={g.url} target="_blank" rel="nofollow sponsored noopener noreferrer">
            {store ? t.profile.buyAt(store) : new URL(g.url).hostname}
          </a>
        ) : null}
      </div>
    </li>
  );
}

function Notice({ title, body, locked = false }: { title: string; body: string; locked?: boolean }) {
  return (
    <section className="notice">
      {locked ? (
        <svg viewBox="0 0 24 24" className="notice__icon" aria-hidden>
          <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
          <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
        </svg>
      ) : null}
      <h2 className="notice__title">{title}</h2>
      <p>{body}</p>
    </section>
  );
}

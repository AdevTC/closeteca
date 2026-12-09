import { statusColors, type CategoryId, type GarmentStatus, type Pattern } from '@vaultrobe/core';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Garment } from '@/components/garment';
import { QrTag } from '@/components/qr-tag';
import { StoreButtons } from '@/components/store-buttons';

import { getDictionary, hasLocale } from './dictionaries';

/** The four pieces on the bed in the hero, positioned as fractions of the bed. */
const BED: Array<{ category: CategoryId; color: string; second?: string; pattern: Pattern; x: number; y: number; w: number; tilt: number; z: number }> = [
  { category: 'tshirt', color: '#F3EFE6', second: '#1F2A4D', pattern: 'striped', x: 5, y: 5, w: 36, tilt: -6, z: 4 },
  { category: 'polo', color: '#2F6B4F', pattern: 'knit', x: 4, y: 52, w: 34, tilt: 5, z: 3 },
  { category: 'jeans', color: '#8FB0D6', pattern: 'denim', x: 30, y: 24, w: 38, tilt: -3, z: 1 },
  { category: 'sneakers', color: '#F2F1EC', pattern: 'solid', x: 62, y: 66, w: 28, tilt: 8, z: 2 },
];

const LAUNDRY: GarmentStatus[] = ['available', 'worn', 'basket', 'washing', 'ironing'];

/** Height of the washing line (a quadratic sag, 24 px deep) at fraction t of its width. */
const sagAt = (t: number) => Math.round(2 + 96 * t * (1 - t));

export default async function Home({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const other = lang === 'es' ? 'en' : 'es';

  return (
    <>
      <header className="masthead">
        <Link href={`/${lang}`} className="wordmark" aria-label="Vaultrobe">
          <svg viewBox="0 0 32 32" aria-hidden className="wordmark__mark">
            <circle cx="16" cy="16" r="15" fill="var(--selvedge)" />
            <path d="M16 8.5a2.6 2.6 0 1 1 2.6 2.6c-1.2 0-2.6.8-2.6 2.2v.6m0 0L6.5 21h19L16 13.9z" fill="none" stroke="var(--thread)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Vaultrobe
        </Link>
        <nav className="masthead__nav">
          <a href="#features">{t.nav.features}</a>
          <a href="#pricing">{t.nav.pricing}</a>
          <Link href={`/${other}`} hrefLang={other} lang={other}>
            {t.nav.otherLanguage}
          </Link>
          <a href="#download" className="masthead__download only-mobile">
            {t.nav.download}
          </a>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero__copy">
            <h1 className="hero__title">
              {t.hero.title.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <p className="hero__body">{t.hero.body}</p>
            <div className="only-mobile hero__stores">
              <StoreButtons labels={t.stores} soon={t.tag.soon} />
            </div>
          </div>

          <div className="bed" role="img" aria-label={t.hero.bedLabel}>
            {BED.map((g, i) => {
              const item = t.hero.items[i]!;
              return (
                <div key={g.category} className="bed__piece" style={{ left: `${g.x}%`, top: `${g.y}%`, width: `${g.w}%`, zIndex: g.z, '--tilt': `${g.tilt}deg`, '--i': i } as React.CSSProperties}>
                  <Garment category={g.category} color={g.color} second={g.second} pattern={g.pattern} className="bed__garment" />
                  <span className="bed__tag">
                    <strong>{item.name}</strong>
                    <span>
                      {item.brand}, {item.size}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          <QrTag scanLabel={t.tag.scan} platforms={t.tag.platforms} hanging className="only-desktop hero__qr" />
        </section>

        <div className="selvedge" aria-hidden />

        <section id="features" className="daily">
          <h2 className="section-title daily__title">{t.daily.title}</h2>
          <ul className="daily__list">
            {t.daily.items.map((item) => (
              <li key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="laundry">
          <div className="laundry__copy">
            <h2 className="section-title">{t.laundry.title}</h2>
            <p>{t.laundry.body}</p>
          </div>
          <div className="line">
            <svg className="line__rope" viewBox="0 0 100 52" preserveAspectRatio="none" aria-hidden>
              <path d="M0 2 Q50 50 100 2" />
            </svg>
            <ol className="line__items" aria-label={t.laundry.lineLabel}>
              {LAUNDRY.map((status, i) => (
                <li key={status} className="line__item" style={{ '--status': statusColors[status], '--i': i, '--sag': `${sagAt((2 * i + 1) / (2 * LAUNDRY.length))}px` } as React.CSSProperties}>
                  <span className="line__pin" aria-hidden />
                  <span className="line__tag">
                    <span className="line__dot" aria-hidden />
                    {t.laundry.steps[i]}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="social">
          <div className="social__copy">
            <h2 className="section-title">{t.social.title}</h2>
            <p>{t.social.body}</p>
            <p className="social__privacy">{t.social.privacy}</p>
          </div>
          <div className="social__demo" aria-hidden>
            <div className="bubble bubble--me">{t.social.question}</div>
            <div className="bubble bubble--friend">
              <span className="bubble__avatar">L</span>
              {t.social.answer}
            </div>
            <div className="listing">
              <Garment category="jacket" color="#1F3D2E" className="listing__garment" />
              <div className="listing__chips">
                <span className="chip chip--price">35 €</span>
                <span className="chip">{t.social.offer}</span>
                <span className="chip chip--fit">{t.social.fits}</span>
              </div>
            </div>
          </div>
        </section>

        <div className="selvedge" aria-hidden />

        <section id="pricing" className="pricing">
          <h2 className="section-title">{t.pricing.title}</h2>
          <div className="plans">
            {t.pricing.plans.map((plan) => (
              <article key={plan.name} className={`plan ${'featured' in plan && plan.featured ? 'plan--featured' : ''}`}>
                <h3>{plan.name}</h3>
                <p className="plan__price">
                  {plan.price}
                  {plan.period ? <span>{plan.period}</span> : null}
                </p>
                <ul>
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="pricing__note">{t.pricing.note}</p>
        </section>

        <section id="download" className="closing">
          <div>
            <h2 className="closing__title">{t.closing.title}</h2>
            <p className="only-desktop">{t.closing.body}</p>
            <div className="only-mobile">
              <StoreButtons labels={t.stores} soon={t.tag.soon} />
            </div>
          </div>
          <QrTag scanLabel={t.tag.scan} platforms={t.tag.platforms} className="only-desktop" />
        </section>
      </main>

      <footer className="footer">
        <span>
          © 2026 {t.footer.rights}
        </span>
        <Link href={`/${other}`} hrefLang={other} lang={other}>
          {t.nav.otherLanguage}
        </Link>
      </footer>
    </>
  );
}

import type { Metadata, Viewport } from 'next';
import { Big_Shoulders, Instrument_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';

import { SITE_URL } from '@/lib/site';

import '../globals.css';
import { getDictionary, hasLocale, LOCALES, ogLocale } from './dictionaries';

const display = Big_Shoulders({ subsets: ['latin'], variable: '--font-display', axes: ['opsz'], adjustFontFallback: false, fallback: ['Arial Narrow', 'sans-serif'] });
const body = Instrument_Sans({ subsets: ['latin'], variable: '--font-body' });

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = getDictionary(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: dict.meta.title,
    description: dict.meta.description,
    alternates: { canonical: `/${lang}`, languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
    openGraph: { title: dict.meta.title, description: dict.meta.description, siteName: 'Closeteca', locale: ogLocale(lang), alternateLocale: LOCALES.filter((l) => l !== lang).map(ogLocale), type: 'website' },
  };
}

export const viewport: Viewport = { themeColor: '#0E1230', colorScheme: 'dark' };

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <html lang={lang} className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}

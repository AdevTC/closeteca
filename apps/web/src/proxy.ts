import { NextResponse, type NextRequest } from 'next/server';

import { DEFAULT_LOCALE, FALLBACK_LOCALE, hasLocale, LOCALES, type Locale } from './app/[lang]/dictionaries';

/**
 * Picks the best supported language from Accept-Language ("de-DE,de;q=0.9,en;q=0.8"): Spanish when
 * the browser says nothing, English when it asks only for languages we don't speak, as in the app.
 */
function preferredLocale(header: string | null): Locale {
  if (!header) return DEFAULT_LOCALE;
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.find((p) => p.trim().startsWith('q='));
      return { lang: tag.toLowerCase().split('-')[0] ?? '', q: q ? Number(q.split('=')[1]) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return (ranked.find((r) => hasLocale(r.lang))?.lang as Locale | undefined) ?? FALLBACK_LOCALE;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (LOCALES.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) return;
  request.nextUrl.pathname = `/${preferredLocale(request.headers.get('accept-language'))}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Pages only: skip Next internals, the store redirect and files with an extension.
  // Profile links (/u/carla.vidal) are pages even though handles can contain dots.
  matcher: ['/((?!_next|get|.*\\..*).*)', '/u/:handle*'],
};

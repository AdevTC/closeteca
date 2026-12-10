import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { palettes, showcase } from '@closeteca/core';
import { ImageResponse } from 'next/og';

import { Garment } from '@/components/garment';
import { getPublicProfile } from '@/lib/profiles';

import { getDictionary, hasLocale } from '../../dictionaries';

export const alt = 'Closeteca';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const fonts = join(process.cwd(), 'assets/fonts');
const [display, body, icon] = await Promise.all([
  readFile(join(fonts, 'BigShoulders_800ExtraBold.ttf')),
  readFile(join(fonts, 'InstrumentSans_500Medium.ttf')),
  readFile(join(process.cwd(), 'src/app/icon.svg')),
]);
const mark = `data:image/svg+xml;base64,${icon.toString('base64')}`;

const c = palettes.dark;
const PIECE = 200;
const CELL = 284;

/** The link preview: name and handle on denim, up to four public pieces hanging from a brass rail. */
export default async function Image({ params }: { params: Promise<{ lang: string; handle: string }> }) {
  const { lang, handle } = await params;
  const locale = hasLocale(lang) ? lang : 'es';
  const t = getDictionary(locale);
  const profile = await getPublicProfile(handle, locale);
  const pieces = profile && !profile.isPrivate ? showcase(profile.garments, 4) : [];

  return new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: c.bg, color: c.text, fontFamily: 'Instrument Sans', position: 'relative' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: pieces.length ? 560 : 1100, padding: '64px 0 84px 72px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: 'Big Shoulders', fontSize: 40 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img> only */}
            <img src={mark} width={34} height={34} alt="" />
            closeteca
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontFamily: 'Big Shoulders', fontSize: profile && profile.name.length > 14 ? 92 : 124, lineHeight: 0.9 }}>{profile?.name ?? 'Closeteca'}</div>
            {profile ? <div style={{ marginTop: 18, fontSize: 36, color: c.brass }}>{`@${profile.handle}`}</div> : null}
            {profile ? (
              <div style={{ marginTop: 14, fontSize: 30, color: c.textMuted }}>
                {profile.isPrivate ? t.profile.privateTitle : profile.garments.length ? t.profile.pieces(profile.garments.length) : t.profile.emptyTitle}
              </div>
            ) : null}
          </div>
        </div>

        {pieces.length ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', width: 2 * CELL, marginTop: pieces.length > 2 ? 70 : 190, alignContent: 'flex-start' }}>
            {pieces.map((g) => (
              <div key={g.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: CELL, height: 250, borderTop: `4px solid ${c.brass}` }}>
                <svg width="64" height="30" viewBox="0 0 64 30" style={{ marginTop: -5 }}>
                  <path d="M32 12V9.5a3.6 3.6 0 1 0-3.6-3.6" fill="none" stroke={c.textMuted} strokeWidth={2} strokeLinecap="round" />
                  <path d="M32 12 4 27h56z" fill="none" stroke={c.textMuted} strokeWidth={2} strokeLinejoin="round" />
                </svg>
                <div style={{ display: 'flex', marginTop: -8 }}>
                  <Garment category={g.category} color={g.colors[0]!.hex} second={g.colors[1]?.hex} pattern={g.pattern} size={PIECE - 10} />
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {/* The selvedge edge along the bottom: cream, a red thread, cream. */}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <div style={{ height: 8, background: c.text }} />
          <div style={{ height: 6, background: c.accent }} />
          <div style={{ height: 8, background: c.text }} />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Big Shoulders', data: display, weight: 800, style: 'normal' },
        { name: 'Instrument Sans', data: body, weight: 500, style: 'normal' },
      ],
    },
  );
}

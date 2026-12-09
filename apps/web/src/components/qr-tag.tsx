import QRCode from 'qrcode';

import { SITE_URL } from '@/lib/site';

interface Props {
  scanLabel: string;
  platforms: string;
  /** Hang from a string dropping in from above (hero) or sit on its own. */
  hanging?: boolean;
  className?: string;
}

/**
 * The download QR, printed on a kraft hang tag: the same tag every garment gets in the app.
 * It encodes /get, which sends iPhones to the App Store and Android phones to Google Play.
 */
export async function QrTag({ scanLabel, platforms, hanging = false, className = '' }: Props) {
  const svg = await QRCode.toString(`${SITE_URL}/get`, {
    type: 'svg',
    margin: 0,
    errorCorrectionLevel: 'M',
    color: { dark: '#1A1F45', light: '#0000' },
  });
  return (
    <figure className={`qr-tag ${hanging ? 'qr-tag--hanging' : ''} ${className}`}>
      {hanging ? (
        <svg className="qr-tag__string" viewBox="0 0 40 160" preserveAspectRatio="none" aria-hidden>
          <path d="M20 0 C 26 60, 14 110, 20 160" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ) : null}
      <div className="qr-tag__card">
        <span className="qr-tag__hole" aria-hidden />
        <div className="qr-tag__code" role="img" aria-label={`QR: ${SITE_URL}/get`} dangerouslySetInnerHTML={{ __html: svg }} />
        <figcaption>
          <span className="qr-tag__scan">{scanLabel}</span>
          <span className="qr-tag__platforms">{platforms}</span>
        </figcaption>
      </div>
    </figure>
  );
}

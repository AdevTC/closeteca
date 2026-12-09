import Link from 'next/link';

/** The app icon in small (the hang tag on indigo, as in src/app/icon.svg) and the name. Links home. */
export function Wordmark({ href }: { href: string }) {
  return (
    <Link href={href} className="wordmark" aria-label="Closeteca">
      <svg viewBox="0 0 32 32" aria-hidden className="wordmark__mark">
        <rect width="32" height="32" rx="7" fill="var(--denim)" />
        <g transform="translate(16 16.9) scale(0.27) rotate(-9)">
          <path d="M-15 -42H15L30 -27V42H-30V-27Z" fill="var(--thread)" stroke="var(--thread)" strokeWidth="7" strokeLinejoin="round" />
          <path
            d="M4.5 0H15.5A4.5 4.5 0 0 1 20 4.5V9.5H13V5.5H9A1.2 1.2 0 0 0 7.8 6.7V24.3A1.2 1.2 0 0 0 9 25.5H13V20.5H20V26.5A4.5 4.5 0 0 1 15.5 31H4.5A4.5 4.5 0 0 1 0 26.5V4.5A4.5 4.5 0 0 1 4.5 0Z"
            transform="translate(0.5 9.5) scale(1.25) translate(-10 -15.5)"
            fill="var(--denim)"
          />
          <path d="M0 -29C-2 -51 14 -63 22 -89" fill="none" stroke="var(--selvedge)" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="0" cy="-29" r="5.2" fill="var(--denim)" stroke="var(--brass)" strokeWidth="2.6" />
        </g>
      </svg>
      closeteca
    </Link>
  );
}

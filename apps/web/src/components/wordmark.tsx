import Link from 'next/link';

/** The selvedge-red badge with a hanger, and the name. Links home. */
export function Wordmark({ href }: { href: string }) {
  return (
    <Link href={href} className="wordmark" aria-label="Vaultrobe">
      <svg viewBox="0 0 32 32" aria-hidden className="wordmark__mark">
        <circle cx="16" cy="16" r="15" fill="var(--selvedge)" />
        <path d="M16 8.5a2.6 2.6 0 1 1 2.6 2.6c-1.2 0-2.6.8-2.6 2.2v.6m0 0L6.5 21h19L16 13.9z" fill="none" stroke="var(--thread)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Vaultrobe
    </Link>
  );
}

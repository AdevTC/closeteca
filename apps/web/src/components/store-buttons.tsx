import { STORE_URLS } from '@/lib/site';

interface Props {
  labels: { ios: string; android: string };
  soon: string;
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="store__icon">
      <path
        fill="currentColor"
        d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.5-1-2.5-3.9zM14 5.5c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"
      />
    </svg>
  );
}

function PlayMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="store__icon">
      <path fill="currentColor" d="M4 2.8v18.4c0 .5.5.8 1 .6l10.6-9.2c.3-.3.3-.8 0-1.1L5 2.2c-.5-.2-1 .1-1 .6zm13.5 7.3-2.3 2 2.3 2 2.9-1.6c.6-.4.6-1.1 0-1.4l-2.9-1z" />
    </svg>
  );
}

/** Store links for people already on their phone. Until the apps are live, a plain notice. */
export function StoreButtons({ labels, soon }: Props) {
  if (!STORE_URLS.ios && !STORE_URLS.android) return <p className="store__soon">{soon}</p>;
  return (
    <div className="store">
      {STORE_URLS.ios ? (
        <a className="store__button" href={STORE_URLS.ios}>
          <AppleMark />
          {labels.ios}
        </a>
      ) : null}
      {STORE_URLS.android ? (
        <a className="store__button" href={STORE_URLS.android}>
          <PlayMark />
          {labels.android}
        </a>
      ) : null}
    </div>
  );
}

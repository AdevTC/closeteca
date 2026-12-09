import Link from 'next/link';

import { Wordmark } from '@/components/wordmark';

import { getDictionary } from '../../dictionaries';

/** Unknown handle. Not-found pages get no params, so it speaks both languages. */
export default function ProfileNotFound() {
  const es = getDictionary('es').profile;
  const en = getDictionary('en').profile;
  return (
    <>
      <header className="masthead">
        <Wordmark href="/" />
      </header>
      <main>
        <section className="notice notice--page">
          <h1 className="notice__title" lang="es">
            {es.missingTitle}
          </h1>
          <p lang="es">{es.missingBody}</p>
          <h2 className="notice__title" lang="en">
            {en.missingTitle}
          </h2>
          <p lang="en">{en.missingBody}</p>
          <Link href="/" className="notice__home">
            {es.home} / {en.home}
          </Link>
        </section>
      </main>
    </>
  );
}

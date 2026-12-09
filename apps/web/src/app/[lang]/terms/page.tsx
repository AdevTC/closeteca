import type { Metadata } from 'next';

import { LegalPage, legalMetadata } from '../legal-page';

export async function generateMetadata({ params }: PageProps<'/[lang]/terms'>): Promise<Metadata> {
  return legalMetadata('terms', (await params).lang);
}

export default async function TermsPage({ params }: PageProps<'/[lang]/terms'>) {
  return <LegalPage kind="terms" lang={(await params).lang} />;
}

import type { Metadata } from 'next';

import { LegalPage, legalMetadata } from '../legal-page';

export async function generateMetadata({ params }: PageProps<'/[lang]/privacy'>): Promise<Metadata> {
  return legalMetadata('privacy', (await params).lang);
}

export default async function PrivacyPage({ params }: PageProps<'/[lang]/privacy'>) {
  return <LegalPage kind="privacy" lang={(await params).lang} />;
}

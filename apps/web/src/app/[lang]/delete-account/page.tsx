import type { Metadata } from 'next';

import { LegalPage, legalMetadata } from '../legal-page';

export async function generateMetadata({ params }: PageProps<'/[lang]/delete-account'>): Promise<Metadata> {
  return legalMetadata('deleteAccount', (await params).lang);
}

export default async function DeleteAccountPage({ params }: PageProps<'/[lang]/delete-account'>) {
  return <LegalPage kind="deleteAccount" lang={(await params).lang} />;
}

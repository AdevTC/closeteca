import { missingForOutfit, type Garment } from '@closeteca/core';
import { router } from 'expo-router';

import { EmptyState } from '@/components/ui/bits';
import { useI18n } from '@/lib/i18n';

/**
 * When no outfit can be formed: if the closet lacks a kind of piece, say which and offer to scan it;
 * if it has them but they're in the laundry, lent or out of season, show `unavailable` and the laundry.
 */
export function NoOutfit({ garments, unavailable }: { garments: Garment[]; unavailable: string }) {
  const { t } = useI18n();
  const missing = missingForOutfit(garments);

  if (missing.length > 0) {
    const pieces = t(missing.length > 1 ? 'today.pieceBoth' : missing[0] === 'top' ? 'today.pieceTop' : 'today.pieceBottom');
    return <EmptyState icon="scan" message={t('today.noOutfitMissing', { pieces })} action={t('today.noOutfitMissingAction')} onAction={() => router.push('/scan')} />;
  }
  return <EmptyState icon="outfits" message={unavailable} action={t('today.noOutfitAction')} onAction={() => router.push('/laundry')} />;
}

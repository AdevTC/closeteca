import { fitVerdict, type Garment } from '@closeteca/core';

import { useI18n } from '@/lib/i18n';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

import { Chip } from './ui/chip';

/** "Your size" / "Close to your size" — computed from the size passport. */
export function FitBadge({ garment }: { garment: Garment }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const passport = useCloset((s) => s.profile.sizePassport);
  const verdict = fitVerdict(passport, garment.category, garment.size, garment.brand);
  const map = {
    fits: { label: t('social.fits'), tone: colors.success },
    close: { label: t('social.close'), tone: colors.brass },
    no: { label: t('social.noFit'), tone: colors.textMuted },
    unknown: { label: t('social.unknownFit'), tone: colors.textMuted },
  } as const;
  const v = map[verdict];
  return <Chip label={v.label} icon={verdict === 'fits' ? 'check' : 'ruler'} tone={v.tone} />;
}

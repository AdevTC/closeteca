import { EXIT_REASONS, parsePrice, type ExitReason } from '@closeteca/core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import type { IconName } from '@/lib/icons';
import { goBack } from '@/lib/nav';
import { useCloset, useGarment } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const REASON_ICONS: Record<ExitReason, IconName> = { sold: 'tag', donated: 'heart', gifted: 'send', recycled: 'sync' };

/** "I don't have it any more": why it left (and what it sold for), then out of the closet. */
export default function LeaveSheet() {
  const params = useLocalSearchParams<{ id: string; reason?: string; price?: string }>();
  const garment = useGarment(params.id);
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const [reason, setReason] = useState<ExitReason | null>(EXIT_REASONS.find((r) => r === params.reason) ?? null);
  const [price, setPrice] = useState(params.price ?? '');

  if (!garment) return null;

  const confirm = () => {
    if (!reason) return;
    const { id, name } = garment;
    const retirement = { date: localToday(), reason, price: reason === 'sold' ? parsePrice(price) : undefined };
    haptic.success();
    goBack('/closet');
    // Out of the closet once the sheet has closed: the screen below (the garment, the ad) then
    // goes back by itself, and the two never go back at once.
    requestAnimationFrame(() => {
      useCloset.getState().retireGarment(id, retirement);
      toast(t('exit.done', { name }));
    });
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
      <ModalHeader title={t('exit.action')} />
      <Txt color="textMuted">{t('exit.body')}</Txt>
      <Txt variant="bodyStrong">{t('exit.reasonLabel')}</Txt>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {EXIT_REASONS.map((r) => {
          const selected = reason === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setReason(r)}
              style={[styles.reason, { borderRadius: radii.field, backgroundColor: selected ? colors.accentSoft : colors.surfaceHigh, borderColor: selected ? colors.accent : 'transparent' }]}>
              <Icon name={REASON_ICONS[r]} size={18} color={selected ? colors.accent : colors.textMuted} />
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {t(`exit.${r}`)}
              </Txt>
              {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
      {reason === 'sold' ? (
        <View style={{ gap: 8 }}>
          <Txt variant="label" color="textMuted">
            {t('exit.priceLabel')}
          </Txt>
          <Field icon="tag" value={price} onChangeText={setPrice} keyboardType="decimal-pad" inputMode="decimal" accessibilityLabel={t('exit.priceLabel')} />
        </View>
      ) : null}
      <Button label={t('exit.confirm')} icon="check" size="lg" disabled={!reason} onPress={confirm} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  reason: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1.5 },
});

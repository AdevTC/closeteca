import { exitSummary, garmentRoom, type Garment } from '@closeteca/core';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { Card, EmptyState } from '@/components/ui/bits';
import { IconButton } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { formatDate, formatMoney } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useCloset, useRetired } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** What left the closet (sold, donated, given away, recycled), with a way back for mistakes. */
export default function ExitsScreen() {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const retired = useRetired();
  const summary = exitSummary(retired);
  const earned = Object.entries(summary.earned)
    .map(([currency, amount]) => formatMoney(amount, locale, currency))
    .join(' + ');

  const when = (g: Garment) => {
    const r = g.retired!;
    const date = formatDate(r.date, locale, { day: 'numeric', month: 'long', year: 'numeric' });
    if (r.reason === 'sold') {
      return r.price !== undefined ? t('exit.soldOn', { date, price: formatMoney(r.price, locale, g.purchase?.currency) }) : t('exit.soldOnNoPrice', { date });
    }
    return t(`exit.${r.reason}On`, { date });
  };

  const restore = (g: Garment) => {
    const { profile, garments, restoreGarment } = useCloset.getState();
    // Coming back takes a place in the free plan, like a new garment.
    if (garmentRoom(profile, garments.length) === 0) {
      toast(t('scan.closetFull'));
      return;
    }
    restoreGarment(g.id);
    haptic.success();
    toast(t('exit.restored', { name: g.name }));
  };

  const remove = (g: Garment) =>
    confirmDestructive(t('garment.deleteTitle'), t('garment.deleteBody'), t('common.delete'), t('common.cancel'), () => useCloset.getState().removeGarment(g.id));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 20 }}>
        <ModalHeader mode="back" />
        <View style={{ gap: 6 }}>
          <Txt variant="title">{t('exit.historyTitle')}</Txt>
          <Txt color="textMuted">{t('exit.historyBody')}</Txt>
        </View>

        {earned ? (
          <Card tone="brass">
            <Txt variant="bodyStrong">{t('exit.earned', { amount: earned })}</Txt>
          </Card>
        ) : null}

        {retired.length === 0 ? (
          <EmptyState icon="closet" message={t('exit.historyEmpty')} />
        ) : (
          <View style={{ gap: 10 }}>
            {retired.map((g) => (
              <View key={g.id} style={[styles.row, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.small }]}>
                  <GarmentArt garment={g} size={52} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="bodyStrong" numberOfLines={1}>
                    {g.name}
                  </Txt>
                  <Txt variant="caption" color="textMuted">
                    {when(g)}
                  </Txt>
                </View>
                <IconButton icon="undo" label={t('exit.restore')} tone="clear" onPress={() => restore(g)} />
                <IconButton icon="trash" label={t('common.delete')} tone="clear" onPress={() => remove(g)} />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10 },
  thumb: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
});

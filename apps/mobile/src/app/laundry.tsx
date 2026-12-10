import { availableActions, type Garment, type LaundryAction } from '@closeteca/core';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { STATUS_ICONS } from '@/lib/icons';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Stage = 'basket' | 'washing' | 'ironing';

const STAGES: Array<{ status: Stage; title: 'laundry.basket' | 'laundry.washing' | 'laundry.ironing'; bulk: LaundryAction; bulkLabel: 'laundry.washAll' | 'laundry.finishAll' | 'laundry.ironAll'; empty: 'laundry.emptyBasket' | 'laundry.emptyWashing' | 'laundry.emptyIroning' }> = [
  { status: 'basket', title: 'laundry.basket', bulk: 'startWash', bulkLabel: 'laundry.washAll', empty: 'laundry.emptyBasket' },
  { status: 'washing', title: 'laundry.washing', bulk: 'finishWash', bulkLabel: 'laundry.finishAll', empty: 'laundry.emptyWashing' },
  { status: 'ironing', title: 'laundry.ironing', bulk: 'iron', bulkLabel: 'laundry.ironAll', empty: 'laundry.emptyIroning' },
];

/** The laundry as a pipeline: basket → washer → ironing board → closet. */
export default function LaundryScreen() {
  const { t } = useI18n();
  const { colors, radii, status: tones } = useTheme();
  const insets = useSafeAreaInsets();
  const garments = useCloset((s) => s.garments);
  const { applyBulk, applyAction } = useCloset.getState();

  const move = (items: Garment[], action: LaundryAction) => {
    const moved = applyBulk(
      items.map((g) => g.id),
      action,
    );
    haptic.success();
    toast(t('laundry.moved', { count: moved }));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 24 }}>
        <ModalHeader mode="back" />
        <View style={{ gap: 6 }}>
          <Txt variant="title">{t('laundry.title')}</Txt>
          <Txt color="textMuted">{t('laundry.subtitle')}</Txt>
        </View>

        {STAGES.map((stage) => {
          const items = garments.filter((g) => g.status === stage.status);
          return (
            <Animated.View key={stage.status} layout={LinearTransition} style={[styles.stage, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
              <View style={styles.stageHead}>
                <Icon name={STATUS_ICONS[stage.status]} size={24} color={tones[stage.status]} />
                <Txt variant="heading" style={{ flex: 1 }}>
                  {t(stage.title)}
                </Txt>
                <Txt variant="number" style={{ color: tones[stage.status] }}>
                  {items.length}
                </Txt>
              </View>
              {items.length === 0 ? (
                <Txt color="textMuted">{t(stage.empty)}</Txt>
              ) : (
                <>
                  <View style={styles.items}>
                    {items.map((g) => {
                      const next = availableActions(g).find((a) => a === stage.bulk) ?? availableActions(g)[0];
                      return (
                        <Pressable
                          key={g.id}
                          accessibilityRole="button"
                          accessibilityLabel={next ? `${g.name}. ${t(`action.${next}`)}` : g.name}
                          onPress={() => router.push({ pathname: '/garment/[id]', params: { id: g.id } })}
                          onLongPress={() => {
                            if (!next) return;
                            haptic.impact();
                            applyAction(g.id, next);
                          }}
                          style={[styles.item, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>
                          <GarmentArt garment={g} size={64} />
                          <Txt variant="caption" numberOfLines={1} style={{ width: 72, textAlign: 'center' }}>
                            {g.name}
                          </Txt>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Button label={t(stage.bulkLabel)} icon={stage.status === 'basket' ? 'bolt' : 'check'} onPress={() => move(items, stage.bulk)} />
                </>
              )}
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { padding: 18, gap: 16 },
  stageHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, gap: 4 },
});

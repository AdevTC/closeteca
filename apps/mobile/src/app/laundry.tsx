import { availableActions, hangToDry, washLoads, type Garment, type LaundryAction, type LoadKind, type WashLoad } from '@closeteca/core';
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
import { STATUS_ICONS, type IconDef, type IconName } from '@/lib/icons';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Stage = 'basket' | 'washing' | 'ironing';

interface StageDef {
  status: Stage;
  title: 'laundry.basket' | 'laundry.washing' | 'laundry.ironing';
  bulk: LaundryAction;
  bulkLabel: 'laundry.washAll' | 'laundry.finishAll' | 'laundry.ironAll';
  empty: 'laundry.emptyBasket' | 'laundry.emptyWashing' | 'laundry.emptyIroning';
}

const STAGES: StageDef[] = [
  { status: 'basket', title: 'laundry.basket', bulk: 'startWash', bulkLabel: 'laundry.washAll', empty: 'laundry.emptyBasket' },
  { status: 'washing', title: 'laundry.washing', bulk: 'finishWash', bulkLabel: 'laundry.finishAll', empty: 'laundry.emptyWashing' },
  { status: 'ironing', title: 'laundry.ironing', bulk: 'iron', bulkLabel: 'laundry.ironAll', empty: 'laundry.emptyIroning' },
];

const LOAD_ICONS: Record<LoadKind, IconName | IconDef> = {
  white: STATUS_ICONS.washing,
  dark: STATUS_ICONS.washing,
  colour: STATUS_ICONS.washing,
  hand: 'handWash',
  dryClean: 'dryClean',
  apart: 'bag',
};

const LOAD_ACTIONS: Record<LoadKind, 'laundry.washLoad' | 'laundry.washHand' | 'laundry.washDryClean' | 'laundry.washApart'> = {
  white: 'laundry.washLoad',
  dark: 'laundry.washLoad',
  colour: 'laundry.washLoad',
  hand: 'laundry.washHand',
  dryClean: 'laundry.washDryClean',
  apart: 'laundry.washApart',
};

/** The laundry as a pipeline: basket (sorted into loads) → washer → ironing board → closet. */
export default function LaundryScreen() {
  const { t } = useI18n();
  const { colors, radii, status: tones } = useTheme();
  const insets = useSafeAreaInsets();
  const garments = useCloset((s) => s.garments);
  const { applyBulk } = useCloset.getState();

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
          const hang = stage.status === 'washing' ? hangToDry(items) : [];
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
              ) : stage.status === 'basket' ? (
                <>
                  <Txt color="textMuted">{t('laundry.loadsBody')}</Txt>
                  {washLoads(items).map((load) => (
                    <Load key={load.kind} load={load} onWash={() => move(load.garments, 'startWash')} />
                  ))}
                  <Button label={t(stage.bulkLabel)} icon="bolt" variant="ghost" onPress={() => move(items, stage.bulk)} />
                </>
              ) : (
                <>
                  <Items items={items} next={stage.bulk} />
                  {hang.length > 0 ? <NoDryer garments={hang} /> : null}
                  <Button label={t(stage.bulkLabel)} icon="check" onPress={() => move(items, stage.bulk)} />
                </>
              )}
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** One load from the basket: what it is, how to wash it, what's in it. */
function Load({ load, onWash }: { load: WashLoad; onWash: () => void }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const name = t(`laundry.load_${load.kind}`);
  const how =
    load.temp !== undefined
      ? t('care.machineAt', { value: load.temp })
      : load.kind === 'hand'
        ? t('laundry.loadHand')
        : load.kind === 'dryClean'
          ? t('laundry.loadDryClean')
          : t('laundry.loadApart');
  return (
    <View style={[styles.load, { borderColor: colors.line, borderRadius: radii.field }]}>
      <View accessible accessibilityRole="header" accessibilityLabel={`${name}, ${load.garments.length}. ${how}`} style={styles.loadHead}>
        <Icon name={LOAD_ICONS[load.kind]} size={20} color={colors.textMuted} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{name}</Txt>
          <Txt variant="caption" color="textMuted">
            {how}
          </Txt>
        </View>
        <Txt variant="label" color="textMuted">
          {load.garments.length}
        </Txt>
      </View>
      <Items items={load.garments} next="startWash" />
      {load.noDryer.length > 0 ? <NoDryer garments={load.noDryer} /> : null}
      <Button label={t(LOAD_ACTIONS[load.kind])} icon={load.kind === 'dryClean' ? 'send' : 'bolt'} variant="secondary" onPress={onWash} />
    </View>
  );
}

/** "No dryer: …": the ones to hang up. */
function NoDryer({ garments }: { garments: Garment[] }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View style={styles.noDryer}>
      <Icon name="thermometer" size={16} color={colors.textMuted} />
      <Txt variant="caption" color="textMuted" style={{ flex: 1 }}>
        {t('laundry.noDryer', { names: garments.map((g) => g.name).join(', ') })}
      </Txt>
    </View>
  );
}

/** The garments of a stage or a load: a tap opens one, a long press moves it a step on. */
function Items({ items, next: preferred }: { items: Garment[]; next: LaundryAction }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const { applyAction } = useCloset.getState();
  return (
    <View style={styles.items}>
      {items.map((g) => {
        const actions = availableActions(g);
        const next = actions.find((a) => a === preferred) ?? actions[0];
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
  );
}

const styles = StyleSheet.create({
  stage: { padding: 18, gap: 16 },
  stageHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  load: { padding: 14, gap: 12, borderWidth: StyleSheet.hairlineWidth },
  loadHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  noDryer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  item: { alignItems: 'center', paddingVertical: 8, paddingHorizontal: 6, gap: 4 },
});

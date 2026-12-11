import { availableActions, costPerWear, exitCandidates, formatSize, indexWears, keepFor, type Garment } from '@closeteca/core';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { HangTag } from '@/components/hang-tag';
import { Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { formatDate, formatMoney, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { STATUS_ICONS } from '@/lib/icons';
import { goBack } from '@/lib/nav';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Decision = 'kept' | 'stored' | 'later';

/**
 * The clean-out review: one by one, the garments you haven't worn in six months. Keep it, store it
 * for the season, sell it (the ad screen) or give it away (the "I don't have it" sheet); what left
 * shows up here because it's no longer in the closet.
 */
export default function ReviewScreen() {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const retired = useCloset((s) => s.retired);
  const logs = useCloset((s) => s.wearLogs);
  const today = localToday();
  const index = useMemo(() => indexWears(logs), [logs]);

  // The list is fixed when the review opens, so keeping or storing a garment doesn't reshuffle it.
  const [queue] = useState(() => exitCandidates(garments, index, today).map((g) => g.id));
  const [decided, setDecided] = useState<Record<string, Decision>>({});
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const gone = useMemo(() => new Set(retired.map((g) => g.id)), [retired]);
  const left = queue.filter((id) => !decided[id] && !gone.has(id) && byId.has(id));
  const current = left.length ? byId.get(left[0]!) : undefined;
  const contentWidth = Math.min(width, 560) - 40;

  const decide = (g: Garment, decision: Decision) => {
    const { updateGarment, applyAction } = useCloset.getState();
    if (decision === 'kept') {
      updateGarment(g.id, keepFor(today));
      toast(t('review.kept'));
    } else if (decision === 'stored') {
      applyAction(g.id, 'store');
      toast(t('status.stored'));
    }
    haptic.tap();
    setDecided((d) => ({ ...d, [g.id]: decision }));
  };

  const counts = {
    kept: queue.filter((id) => decided[id] === 'kept').length,
    stored: queue.filter((id) => decided[id] === 'stored').length,
    out: queue.filter((id) => gone.has(id)).length,
    later: queue.filter((id) => decided[id] === 'later').length,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 20 }}>
        <ModalHeader mode="back" title={t('review.title')} />

        {queue.length === 0 ? (
          <View style={{ gap: 12 }}>
            <Txt variant="title">{t('review.emptyTitle')}</Txt>
            <EmptyState icon="check" message={t('review.emptyBody')} />
          </View>
        ) : current ? (
          <Animated.View key={current.id} entering={FadeIn.duration(220)} style={{ gap: 18 }}>
            <View style={{ gap: 8 }}>
              <Txt variant="label" color="textMuted">
                {t('review.progress', { current: queue.length - left.length + 1, total: queue.length })}
              </Txt>
              <View style={[styles.track, { backgroundColor: colors.surfaceHigh, borderRadius: radii.small }]}>
                <View style={[styles.fill, { width: `${((queue.length - left.length) / queue.length) * 100}%`, backgroundColor: colors.brass, borderRadius: radii.small }]} />
              </View>
            </View>

            <View style={[styles.stage, { height: contentWidth * 0.7, borderRadius: radii.sheet, backgroundColor: colors.garmentStage }]}>
              <GarmentArt garment={current} size={contentWidth * 0.56} />
            </View>

            <View style={{ gap: 4 }}>
              <Txt variant="title">{current.name}</Txt>
              <Txt variant="bodyStrong" color="textMuted">
                {idleLine(current)}
              </Txt>
            </View>

            <HangTag
              brand={current.brand ?? t(`category.${current.category}`)}
              size={formatSize(current.size) || '—'}
              rows={[
                { label: t('garment.wears'), value: String(index.count.get(current.id) ?? 0) },
                ...(current.purchase?.price !== undefined ? [{ label: t('garment.price'), value: formatMoney(current.purchase.price, locale, current.purchase.currency) }] : []),
                ...(current.purchase?.price !== undefined
                  ? [{ label: t('garment.costPerWear'), value: formatMoney(Math.round((costPerWear(current, index.count.get(current.id) ?? 0) ?? 0) * 100) / 100, locale, current.purchase.currency), emphasis: true }]
                  : []),
              ]}
            />

            <View style={styles.grid}>
              <Button label={t('review.keep')} icon="heart" variant="secondary" grow onPress={() => decide(current, 'kept')} />
              <Button label={t('review.sell')} icon="tag" variant="brass" grow onPress={() => router.push({ pathname: '/sell/[id]', params: { id: current.id } })} />
            </View>
            <View style={styles.grid}>
              <Button label={t('review.give')} icon="send" variant="secondary" grow onPress={() => router.push({ pathname: '/leave/[id]', params: { id: current.id, reason: 'donated' } })} />
              {/* Only clean clothes go away for the season (laundry.ts). */}
              {availableActions(current).includes('store') ? (
                <Button label={t('review.store')} icon={STATUS_ICONS.stored} variant="secondary" grow onPress={() => decide(current, 'stored')} />
              ) : null}
            </View>
            <Button label={t('review.later')} icon="clock" variant="ghost" onPress={() => decide(current, 'later')} />
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn.duration(220)} style={{ gap: 18 }}>
            <View style={{ gap: 6 }}>
              <Txt variant="title">{t('review.doneTitle')}</Txt>
              <Txt color="textMuted">{t('review.doneBody')}</Txt>
            </View>
            <View style={styles.tiles}>
              {(
                [
                  ['doneKept', counts.kept],
                  ['doneStored', counts.stored],
                  ['doneOut', counts.out],
                  ['doneLater', counts.later],
                ] as const
              ).map(([key, n]) => (
                <Card key={key} style={styles.tile}>
                  <Txt variant="number">{n}</Txt>
                  <Txt variant="label" color="textMuted">
                    {t(`review.${key}`)}
                  </Txt>
                </Card>
              ))}
            </View>
            {counts.out > 0 ? <Button label={t('exit.historyTitle')} variant="secondary" onPress={() => router.replace('/exits')} /> : null}
            <Button label={t('common.done')} size="lg" onPress={() => goBack('/')} />
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );

  function idleLine(g: Garment): string {
    const last = index.last.get(g.id);
    const opts: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
    return last
      ? t('review.idleSince', { date: formatDate(last, locale, opts) })
      : t('review.neverWorn', { date: formatDate(g.purchase?.date ?? g.createdAt.slice(0, 10), locale, opts) });
  }
}

const styles = StyleSheet.create({
  track: { height: 6, overflow: 'hidden' },
  fill: { height: 6 },
  stage: { alignItems: 'center', justifyContent: 'center' },
  // Wraps when two labels do not fit side by side (a narrow phone, a long language).
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexGrow: 1, flexBasis: '45%', gap: 4 },
});

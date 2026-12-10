import { closetWrapped, familyDef, WRAPPED_MIN_DAYS, wrappedYear, type Garment, type Wrapped } from '@closeteca/core';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { formatDate, formatMoney, formatPercent, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { shareViewImage } from '@/lib/share-image';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** Room between the card's edge and its content, and the selvedge strip on its left. */
const PAD = 22;
const SELVEDGE = 14;

/** The year in the closet, told in cards that can each be shared as a picture. */
export default function WrappedScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);

  const today = localToday();
  const year = wrappedYear(today);
  const wrapped = closetWrapped(garments, logs, year, today);
  const cardWidth = Math.min(width, 560) - 40;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 20, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch' }}>
          <ModalHeader mode="back" />
        </View>
        {wrapped ? (
          <Cards wrapped={wrapped} garments={garments} width={cardWidth} />
        ) : (
          <View style={{ alignSelf: 'stretch', gap: 16 }}>
            <Txt variant="title">{t('wrapped.emptyTitle')}</Txt>
            <EmptyState icon="calendar" message={t('wrapped.emptyBody', { count: WRAPPED_MIN_DAYS, year })} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Cards({ wrapped: w, garments, width }: { wrapped: Wrapped; garments: Garment[]; width: number }) {
  const { t, locale } = useI18n();
  const { colors, radii, type } = useTheme();
  const byId = new Map(garments.map((g) => [g.id, g]));
  const get = (id: string) => byId.get(id)!;
  const inner = width - SELVEDGE - PAD * 2;
  const day = (date: string) => formatDate(date, locale, { day: 'numeric', month: 'long' });
  const finished = w.through.endsWith('-12-31');
  // Three to a row; whole pixels, or rounding can push the third onto the next row.
  const tile = Math.floor((inner - 20) / 3);
  const [first, ...rest] = w.topWorn;

  return (
    <>
      <WrappedCard year={w.year} width={width} label={finished ? String(w.year) : t('wrapped.through', { date: day(w.through) })}>
        <View style={{ gap: 4 }}>
          <Txt variant="display" style={{ color: colors.accent, fontSize: type.display * 2, lineHeight: type.display * 1.9 }}>
            {w.year}
          </Txt>
          <Txt variant="heading">{t('wrapped.coverTitle')}</Txt>
        </View>
        <View style={{ gap: 14 }}>
          <Stat value={w.daysLogged} label={t('wrapped.daysLogged', { count: w.daysLogged })} />
          <Stat value={w.wears} label={t('wrapped.wears', { count: w.wears })} />
          <Stat value={w.worn} label={t('wrapped.worn', { count: w.worn })} />
        </View>
      </WrappedCard>

      {first ? (
        <WrappedCard year={w.year} width={width} label={t('wrapped.topTitle')}>
          <View style={{ gap: 12 }}>
            <View style={[styles.stage, { backgroundColor: colors.garmentStage, borderRadius: radii.tile, height: inner * 0.62 }]}>
              <GarmentArt garment={get(first.garmentId)} size={inner * 0.56} capturable />
            </View>
            <View>
              <Txt variant="heading">{get(first.garmentId).name}</Txt>
              <Txt color="textMuted">{t('common.wears', { count: first.wears })}</Txt>
            </View>
          </View>
          {rest.length > 0 ? (
            <View style={{ gap: 8 }}>
              {rest.map((r, i) => (
                <View key={r.garmentId} style={styles.row}>
                  <Txt variant="number" color="textFaint" style={{ width: 22 }}>
                    {i + 2}
                  </Txt>
                  <GarmentArt garment={get(r.garmentId)} size={40} capturable />
                  <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
                    {get(r.garmentId).name}
                  </Txt>
                  <Txt variant="label" color="textMuted">
                    {t('common.wears', { count: r.wears })}
                  </Txt>
                </View>
              ))}
            </View>
          ) : null}
        </WrappedCard>
      ) : null}

      {w.bestValue ? (
        <WrappedCard year={w.year} width={width} label={t('wrapped.bestValueTitle')}>
          <View style={styles.row}>
            <View style={[styles.stage, { backgroundColor: colors.garmentStage, borderRadius: radii.tile, width: inner * 0.42, height: inner * 0.42 }]}>
              <GarmentArt garment={get(w.bestValue.garmentId)} size={inner * 0.38} capturable />
            </View>
            <Txt variant="heading" style={{ flex: 1 }}>
              {get(w.bestValue.garmentId).name}
            </Txt>
          </View>
          <View style={{ gap: 6 }}>
            <Txt variant="display" style={{ color: colors.brass }}>
              {formatMoney(w.bestValue.costPerWear, locale, get(w.bestValue.garmentId).purchase?.currency)}
            </Txt>
            <Txt variant="subheading" color="brass">
              {t('wrapped.perWear')}
            </Txt>
            <Txt color="textMuted">
              {t('wrapped.bestValueBody', { count: w.bestValue.wears, price: formatMoney(get(w.bestValue.garmentId).purchase?.price, locale, get(w.bestValue.garmentId).purchase?.currency) })}
            </Txt>
          </View>
        </WrappedCard>
      ) : null}

      {w.colour ? (
        <WrappedCard year={w.year} width={width} label={t('wrapped.colourTitle')}>
          <View style={[styles.swatch, { backgroundColor: familyDef(w.colour.family).hex, borderColor: colors.line, borderRadius: radii.tile, height: inner * 0.7 }]} />
          <View style={{ gap: 4 }}>
            <Txt variant="display" numberOfLines={1} adjustsFontSizeToFit>
              {t(`color.${w.colour.family}`)}
            </Txt>
            <Txt color="textMuted">{t('wrapped.colourBody', { share: formatPercent(w.colour.share, locale) })}</Txt>
          </View>
        </WrappedCard>
      ) : null}

      {w.longestStreak && w.busiestMonth ? (
        <WrappedCard year={w.year} width={width} label={t('wrapped.streakTitle')}>
          <View style={{ gap: 6 }}>
            <Txt variant="display" style={{ color: colors.accent }}>
              {t('wrapped.streak', { count: w.longestStreak.days })}
            </Txt>
            <Txt color="textMuted">{t('wrapped.streakRange', { from: day(w.longestStreak.from), to: day(w.longestStreak.to) })}</Txt>
          </View>
          <View style={{ gap: 10 }}>
            <MonthBars perMonth={w.perMonth} busiest={w.busiestMonth.month} height={inner * 0.4} />
            <Txt>{t('wrapped.month', { count: w.busiestMonth.days, month: monthName(w.year, w.busiestMonth.month, locale) })}</Txt>
          </View>
        </WrappedCard>
      ) : null}

      {w.favouriteOutfit ? (
        <WrappedCard year={w.year} width={width} label={t('wrapped.outfitTitle')}>
          <OutfitFlatlay garments={w.favouriteOutfit.garmentIds.map(get)} width={inner} interactive={false} capturable />
          <Txt variant="subheading">{t('wrapped.outfitBody', { count: w.favouriteOutfit.times })}</Txt>
        </WrappedCard>
      ) : null}

      <WrappedCard year={w.year} width={width} label={t('wrapped.styleTitle', { year: w.year })}>
        <Txt variant="display" numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.accent, fontSize: type.display * 1.4, lineHeight: type.display * 1.35 }}>
          {t(`style.${w.style}`)}
        </Txt>
        <Txt variant="subheading">{t(`styleDescription.${w.style}`)}</Txt>
      </WrappedCard>

      <WrappedCard year={w.year} width={width} label={t('wrapped.closetTitle')}>
        <View style={{ gap: 12 }}>
          <Txt variant="display" style={{ fontSize: type.display * 1.6, lineHeight: type.display * 1.55 }}>
            {formatPercent(w.closetShare, locale)}
          </Txt>
          <View style={[styles.track, { backgroundColor: colors.surfaceHigh, borderRadius: radii.chip }]}>
            <View style={{ width: `${Math.max(2, w.closetShare * 100)}%`, backgroundColor: colors.accent, borderRadius: radii.chip }} />
          </View>
          <Txt variant="subheading">{t('wrapped.closetBody', { worn: Math.min(w.worn, w.closetSize), total: w.closetSize })}</Txt>
        </View>
        {w.added.count > 0 ? (
          <Txt color="textMuted">
            {w.added.spent > 0 ? t('wrapped.addedSpent', { count: w.added.count, spent: formatMoney(Math.round(w.added.spent), locale) }) : t('wrapped.added', { count: w.added.count })}
          </Txt>
        ) : null}
      </WrappedCard>

      {w.forgotten.length > 0 ? (
        <WrappedCard year={w.year} width={width} label={t('wrapped.forgottenTitle')}>
          <Txt variant="heading">{t('wrapped.forgotten', { count: w.forgotten.length })}</Txt>
          <View style={styles.grid}>
            {w.forgotten.slice(0, 6).map((id) => (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={get(id).name} onPress={() => router.push(`/garment/${id}`)}>
                <View style={[styles.stage, { backgroundColor: colors.garmentStage, borderRadius: radii.tile, width: tile, height: tile }]}>
                  <GarmentArt garment={get(id)} size={tile - 12} capturable />
                </View>
              </Pressable>
            ))}
          </View>
          <Txt color="textMuted">{t('wrapped.forgottenBody')}</Txt>
        </WrappedCard>
      ) : null}
    </>
  );
}

const monthName = (year: number, month: number, locale: string) => {
  const name = new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString(locale, { month: 'long', timeZone: 'UTC' });
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
};

/**
 * A card of the year, shaped like a cut of selvedge denim: its finished edge runs down the left
 * with the red thread. 4:5, so it fits a story or a post when shared as a picture.
 */
function WrappedCard({ year, width, label, children }: { year: number; width: number; label: string; children: ReactNode }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    haptic.tap();
    setSharing(true);
    try {
      await shareViewImage(card, t('wrapped.shareTitle', { year }));
    } catch {
      toast(t('wrapped.shareFailed'));
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={{ width, gap: 10 }}>
      <View ref={card} collapsable={false} style={[styles.card, { minHeight: width * 1.25, backgroundColor: colors.surface, borderRadius: radii.sheet }]}>
        <View style={[styles.selvedge, { width: SELVEDGE, backgroundColor: colors.surfaceHigh }]}>
          <View style={[styles.thread, { backgroundColor: colors.accent }]} />
        </View>
        <View style={styles.content}>
          <Txt variant="label" color="textMuted">
            {label}
          </Txt>
          <View style={styles.body}>{children}</View>
          <View style={styles.signature}>
            <Txt variant="caption" color="textFaint">
              {t('wrapped.signature')}
            </Txt>
            <Txt variant="caption" color="brass">
              {year}
            </Txt>
          </View>
        </View>
      </View>
      <Button label={t('wrapped.shareCard')} icon="share" variant="ghost" size="sm" loading={sharing} onPress={share} />
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { borderColor: colors.line }]}>
      <Txt variant="number" style={{ minWidth: 64 }}>
        {value}
      </Txt>
      <Txt color="textMuted" style={{ flex: 1 }}>
        {label}
      </Txt>
    </View>
  );
}

/** Days logged in each month as bars, the busiest one in red. */
function MonthBars({ perMonth, busiest, height }: { perMonth: number[]; busiest: number; height: number }) {
  const { colors, radii } = useTheme();
  const { locale } = useI18n();
  const max = Math.max(1, ...perMonth);
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ gap: 6 }}>
      <View style={[styles.bars, { height }]}>
        {perMonth.map((n, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: n === 0 ? 2 : Math.max(4, (n / max) * height),
              borderRadius: radii.small / 2,
              backgroundColor: i + 1 === busiest ? colors.accent : n === 0 ? colors.line : colors.textFaint,
            }}
          />
        ))}
      </View>
      <View style={styles.barLabels}>
        {perMonth.map((_, i) => (
          <Txt key={i} variant="caption" color="textFaint" align="center" style={{ flex: 1 }}>
            {new Date(Date.UTC(2000, i, 15)).toLocaleDateString(locale, { month: 'narrow', timeZone: 'UTC' })}
          </Txt>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', overflow: 'hidden' },
  selvedge: { alignItems: 'center' },
  thread: { width: 2, flex: 1 },
  content: { flex: 1, padding: PAD, gap: 18 },
  body: { flex: 1, justifyContent: 'space-between', gap: 20 },
  signature: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatch: { borderWidth: StyleSheet.hairlineWidth },
  track: { height: 10, flexDirection: 'row', overflow: 'hidden' },
  stat: { flexDirection: 'row', alignItems: 'baseline', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  barLabels: { flexDirection: 'row', gap: 5 },
});

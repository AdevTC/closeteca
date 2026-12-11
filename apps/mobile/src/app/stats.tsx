import { CORE_SHARE, familyDef, moneyStats, periodStart, STATS_PERIODS, wearStats, type MoneyStats, type StatsPeriod, type WearStats, type WearValue } from '@closeteca/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader, Section } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { haptic } from '@/lib/feedback';
import { formatDate, formatMoney, formatPercent, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useCloset, useRetired } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
/** Colours named in the comparison; the rest fold into "other". */
const TOP_COLOURS = 8;
const CHART_HEIGHT = 112;
/** Bars never fill their slot (marks guide: at most 24 px). */
const BAR_MAX = 20;

/** The closet's numbers: what you wear, what you spend and what pays off. */
export default function StatsScreen() {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);
  const retired = useRetired();
  const [period, setPeriod] = useState<StatsPeriod>('month');
  const today = localToday();

  const wear = wearStats(garments, logs, today, periodStart(period, today));
  const money = moneyStats(garments, retired, logs, today);
  const cash = (amount: number) => formatMoney(Math.round(amount * 100) / 100, locale, money.currency);

  if (garments.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 20 }}>
          <ModalHeader mode="back" />
          <Txt variant="title">{t('stats.title')}</Txt>
          <EmptyState icon="closet" message={t('stats.empty')} />
        </ScrollView>
      </View>
    );
  }

  const share = wear.owned ? wear.worn / wear.owned : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 24 }}>
        <ModalHeader mode="back" />
        <View style={{ gap: 6 }}>
          <Txt variant="title">{t('stats.title')}</Txt>
          <Txt color="textMuted">{t('stats.body')}</Txt>
        </View>

        <Segmented value={period} onChange={setPeriod} options={STATS_PERIODS.map((p) => ({ value: p, label: t(`stats.period_${p}`) }))} />

        {wear.wears === 0 ? (
          <EmptyState icon="calendar" message={t('stats.nothing')} action={t('stats.nothingAction')} onAction={() => router.push('/diary')} />
        ) : (
          <>
            <View style={{ gap: 10 }} accessible accessibilityLabel={`${t('stats.heroLabel')} ${formatPercent(share, locale)} ${t(`stats.hero_${period}`)}. ${t('stats.worn', { worn: wear.worn, owned: wear.owned })}.`}>
              <Txt variant="label" color="textMuted">
                {t('stats.heroLabel')}
              </Txt>
              <Txt variant="display">{formatPercent(share, locale)}</Txt>
              <Txt color="textMuted">{t(`stats.hero_${period}`)}</Txt>
              <Meter share={share} />
              <Txt variant="caption">
                {t('stats.worn', { worn: wear.worn, owned: wear.owned })}. {t('stats.logged', { count: wear.days })}.
              </Txt>
            </View>

            <Card>
              <Txt variant="bodyStrong">
                {wear.core ? t('stats.core', { share: formatPercent(wear.core.share, locale), core: formatPercent(CORE_SHARE, locale) }) : t('stats.coreSoon')}
              </Txt>
            </Card>

            <Section title={t('stats.slotsTitle')}>
              <View style={{ gap: 14 }}>
                {wear.slots.map((s) => (
                  <View
                    key={s.slot}
                    style={{ gap: 6 }}
                    accessible
                    accessibilityLabel={t('stats.slotLabel', { slot: t(`slot.${s.slot}`), worn: s.worn, owned: s.owned })}>
                    <View style={styles.between}>
                      <Txt variant="bodyStrong">{t(`slot.${s.slot}`)}</Txt>
                      <Txt variant="label" color="textMuted">
                        {t('stats.slotWorn', { worn: s.worn, owned: s.owned })}
                      </Txt>
                    </View>
                    <Meter share={s.worn / s.owned} />
                  </View>
                ))}
              </View>
            </Section>

            <Colours colours={wear.colours} />

            {wear.brands.length > 0 ? (
              <Section title={t('stats.brandsTitle')}>
                <View style={{ gap: 8 }}>
                  {wear.brands.map((b) => (
                    <View key={b.brand} style={[styles.row, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Txt variant="bodyStrong" numberOfLines={1}>
                          {b.brand}
                        </Txt>
                        <Txt variant="caption">{t('common.garments', { count: b.owned })}</Txt>
                      </View>
                      <Txt variant="label">{t('common.wears', { count: b.wears })}</Txt>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}
          </>
        )}

        <Section title={t('stats.moneyTitle')}>
          <View style={{ gap: 14 }}>
            <Txt variant="caption">{t('stats.moneyBody')}</Txt>
            {money.bought === 0 && money.recovered === 0 ? (
              <Txt color="textMuted">{t('stats.noSpending')}</Txt>
            ) : (
              <>
                <View style={styles.tiles}>
                  {[
                    [t('stats.spent'), cash(money.spent)],
                    [t('stats.bought'), String(money.bought)],
                    ...(money.bought > 0 ? [[t('stats.average'), cash(money.spent / money.bought)]] : []),
                    ...(money.recovered > 0 ? [[t('stats.recovered'), cash(money.recovered)]] : []),
                  ].map(([label, value]) => (
                    <View key={label} style={[styles.tile, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                      <Txt variant="number">{value}</Txt>
                      <Txt variant="caption">{label}</Txt>
                    </View>
                  ))}
                </View>
                {money.bought > 0 ? <Spending months={money.months} cash={cash} /> : null}
              </>
            )}
          </View>
        </Section>

        {money.best.length > 0 ? <ValueList title={t('stats.bestTitle')} body={t('stats.bestBody')} values={money.best} cash={cash} /> : null}
        {money.worst.length > 0 ? <ValueList title={t('stats.worstTitle')} body={t('stats.worstBody')} values={money.worst} cash={cash} /> : null}

        {money.idle.garments.length > 0 ? (
          <Card tone="brass">
            <Txt variant="heading">{t('stats.idleTitle')}</Txt>
            <Txt>
              {money.idle.value > 0
                ? t('stats.idle', { count: money.idle.garments.length, amount: cash(money.idle.value) })
                : t('stats.idleNoPrice', { count: money.idle.garments.length })}
            </Txt>
            <Button label={t('review.entryAction')} variant="brass" onPress={() => router.push('/review')} />
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}

/** A thin bar for one share: the fill in the accent, the rest a lighter step of the surface. */
function Meter({ share }: { share: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.meter, { backgroundColor: colors.surfaceHigh }]}>
      {share > 0 ? <View style={[styles.meter, { width: `${Math.max(2, Math.min(1, share) * 100)}%`, backgroundColor: colors.accent }]} /> : null}
    </View>
  );
}

interface ColourRow {
  key: string;
  name: string;
  hex: string;
  owned: number;
  wears: number;
  /** The colours folded together: drawn fainter than any real one, so it never reads as grey. */
  other?: boolean;
}

/** What you own next to what you wear, by main colour: two bars in the same order, and the numbers. */
function Colours({ colours }: { colours: WearStats['colours'] }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  if (colours.length === 0) return null;

  const shown = colours.slice(0, TOP_COLOURS);
  const rest = colours.slice(TOP_COLOURS);
  const rows: ColourRow[] = shown.map((c) => ({
    key: c.family,
    name: t(`color.${c.family}`),
    hex: familyDef(c.family).hex,
    owned: c.owned,
    wears: c.wears,
  }));
  if (rest.length > 0) {
    rows.push({
      key: 'other',
      name: t('stats.coloursOther'),
      hex: colors.textFaint,
      other: true,
      owned: rest.reduce((s, c) => s + c.owned, 0),
      wears: rest.reduce((s, c) => s + c.wears, 0),
    });
  }
  const ownedTotal = rows.reduce((s, r) => s + r.owned, 0) || 1;
  const wearsTotal = rows.reduce((s, r) => s + r.wears, 0) || 1;

  const strip = (label: string, value: (r: ColourRow) => number) => (
    <View style={{ gap: 6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Txt variant="caption">{label}</Txt>
      <View style={[styles.strip, { backgroundColor: colors.surfaceHigh }]}>
        {rows.map((r) => (value(r) > 0 ? <View key={r.key} style={[styles.segment, { flex: value(r), backgroundColor: r.hex, opacity: r.other ? 0.35 : 1, borderColor: colors.textFaint }]} /> : null))}
      </View>
    </View>
  );

  return (
    <Section title={t('stats.coloursTitle')}>
      <View style={{ gap: 14 }}>
        <Txt variant="caption">{t('stats.coloursBody')}</Txt>
        {strip(t('stats.coloursOwned'), (r) => r.owned)}
        {strip(t('stats.coloursWorn'), (r) => r.wears)}
        <View style={{ gap: 8 }}>
          <View style={styles.colourRow}>
            <View style={{ flex: 1 }} />
            <Txt variant="caption" align="right" numberOfLines={2} style={styles.colourCell}>
              {t('stats.coloursOwned')}
            </Txt>
            <Txt variant="caption" align="right" numberOfLines={2} style={styles.colourCell}>
              {t('stats.coloursWorn')}
            </Txt>
          </View>
          {rows.map((r) => (
            <View key={r.key} style={styles.colourRow} accessible accessibilityLabel={`${r.name}: ${t('stats.coloursOwned')} ${formatPercent(r.owned / ownedTotal, locale)}, ${t('stats.coloursWorn')} ${formatPercent(r.wears / wearsTotal, locale)}`}>
              <View style={[styles.swatch, { backgroundColor: r.hex, opacity: r.other ? 0.35 : 1, borderColor: colors.textFaint }]} />
              <Txt variant="label" numberOfLines={1} style={{ flex: 1 }}>
                {r.name}
              </Txt>
              <Txt variant="label" align="right" style={[styles.colourCell, styles.tabular]}>
                {formatPercent(r.owned / ownedTotal, locale)}
              </Txt>
              <Txt variant="label" align="right" style={[styles.colourCell, styles.tabular]}>
                {formatPercent(r.wears / wearsTotal, locale)}
              </Txt>
            </View>
          ))}
        </View>
      </View>
    </Section>
  );
}

/** Twelve months of spending as columns; tap one to read it. Starts on the month you spent most. */
function Spending({ months, cash }: { months: MoneyStats['months']; cash: (n: number) => string }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const max = Math.max(...months.map((m) => m.spent));
  const peak = months.findIndex((m) => m.spent === max);
  const [picked, setPicked] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const selected = picked ?? peak;
  const slot = width / months.length;
  const bar = Math.max(4, Math.min(BAR_MAX, slot - 6));

  const describe = (m: MoneyStats['months'][number]) => {
    const month = capitalize(formatDate(`${m.month}-01`, locale, { month: 'long', year: 'numeric' }));
    return m.bought > 0 ? t('stats.month', { month, amount: cash(m.spent), count: m.bought }) : t('stats.monthNone', { month });
  };

  return (
    <View style={{ gap: 10 }}>
      <Txt variant="bodyStrong" accessibilityLiveRegion="polite">
        {describe(months[selected])}
      </Txt>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[styles.chart, { height: CHART_HEIGHT }]}>
          {months.map((m, i) => {
            const h = max > 0 ? Math.round((m.spent / max) * (CHART_HEIGHT - 4)) : 0;
            const on = i === selected;
            return (
              <Pressable
                key={m.month}
                accessibilityRole="button"
                accessibilityLabel={describe(m)}
                accessibilityState={{ selected: on }}
                onPress={() => {
                  if (!on) haptic.tap();
                  setPicked(i);
                }}
                style={[styles.column, { width: slot }]}>
                {h > 0 ? <View style={{ width: bar, height: Math.max(2, h), backgroundColor: colors.accent, opacity: on ? 1 : 0.45, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} /> : null}
              </Pressable>
            );
          })}
        </View>
        <View style={{ height: 1, backgroundColor: colors.line }} />
        <View style={styles.axis} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {months.map((m, i) => (
            <Txt key={m.month} variant="caption" align="center" color={i === selected ? 'text' : 'textFaint'} style={{ width: slot }}>
              {formatDate(`${m.month}-01`, locale, { month: 'narrow' })}
            </Txt>
          ))}
        </View>
      </View>
      <Txt variant="caption">{t('stats.chartHint')}</Txt>
    </View>
  );
}

/** Garments with what each wear has cost; tap one to open it. */
function ValueList({ title, body, values, cash }: { title: string; body: string; values: WearValue[]; cash: (n: number) => string }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  return (
    <Section title={title}>
      <View style={{ gap: 8 }}>
        <Txt variant="caption">{body}</Txt>
        {values.map((v) => (
          <Pressable
            key={v.garment.id}
            accessibilityRole="button"
            accessibilityLabel={`${v.garment.name}. ${t('common.wears', { count: v.wears })}. ${t('stats.perWear', { amount: cash(v.costPerWear) })}`}
            onPress={() => router.push({ pathname: '/garment/[id]', params: { id: v.garment.id } })}
            style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderRadius: radii.tile, opacity: pressed ? 0.85 : 1 }]}>
            <View style={[styles.thumb, { backgroundColor: colors.garmentStage, borderRadius: radii.small }]}>
              <GarmentArt garment={v.garment} size={44} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong" numberOfLines={1}>
                {v.garment.name}
              </Txt>
              <Txt variant="caption">{t('common.wears', { count: v.wears })}</Txt>
            </View>
            {/* The section says it is per wear; the amount alone leaves the name room. */}
            <Txt variant="bodyStrong" style={styles.tabular}>
              {cash(v.costPerWear)}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  meter: { height: 8, borderRadius: 4 },
  strip: { flexDirection: 'row', height: 14, padding: 2, gap: 2, borderRadius: 7 },
  // Real garment colours: navy or black on a dark track need the same hairline as the swatches.
  segment: { borderRadius: 3, borderWidth: StyleSheet.hairlineWidth },
  colourRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  colourCell: { width: 84 },
  tabular: { fontVariant: ['tabular-nums'] },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: StyleSheet.hairlineWidth },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '40%', padding: 16, gap: 2 },
  chart: { flexDirection: 'row', alignItems: 'flex-end' },
  column: { height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  axis: { flexDirection: 'row', paddingTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
});

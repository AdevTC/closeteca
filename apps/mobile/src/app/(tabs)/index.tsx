import { closetWrapped, computeStyleDNA, exitCandidates, fixedForDay, forgotten, indexWears, laundrySummary, outfitForDay, wearStreak, wrappedYear, type Garment } from '@closeteca/core';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { GarmentTile } from '@/components/garment-tile';
import { NoOutfit } from '@/components/no-outfit';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { Avatar, Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Screen, Section } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { WeatherGlance } from '@/components/weather-glance';
import { haptic, toast } from '@/lib/feedback';
import { localToday, longToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { STATUS_ICONS } from '@/lib/icons';
import { useSampleMode, useCloset } from '@/lib/store';
import { useStoreShots } from '@/lib/store-shots';
import { useTheme } from '@/lib/theme';
import { useForecast } from '@/lib/use-forecast';

export default function TodayScreen() {
  const { t, locale } = useI18n();
  const sample = useSampleMode();
  const storeShots = useStoreShots((s) => s.on);
  const { colors, status: tones } = useTheme();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);
  const profile = useCloset((s) => s.profile);
  const seed = useCloset((s) => s.todaySeed);
  const shuffle = useCloset((s) => s.shuffleToday);
  const plan = useCloset((s) => s.plan);
  const pins = useCloset((s) => s.dayPins);
  const shuffledOn = useCloset((s) => s.shuffledOn);
  const logWear = useCloset((s) => s.logWear);
  const forecast = useForecast();
  const [changing, setChanging] = useState(false);

  const today = localToday();
  const weather = forecast.find((w) => w.date === today) ?? forecast[0];
  const index = useMemo(() => indexWears(logs), [logs]);
  const dna = useMemo(() => computeStyleDNA(garments), [garments]);
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  // The planned outfit, or the one this morning's reminder announced, until "show another".
  const fixed = useMemo(() => fixedForDay(today, plan, pins, shuffledOn), [today, plan, pins, shuffledOn]);
  const suggestion = useMemo(
    () => outfitForDay(garments, { date: today, weather, seed, lastWorn: index.last, preferredStyles: [dna.primary] }, fixed),
    [garments, today, weather, seed, index, dna.primary, fixed],
  );
  const todayLog = logs.find((l) => l.date === today);
  const laundry = laundrySummary(garments);
  const stale = useMemo(() => forgotten(garments, index, today, 45).slice(0, 8), [garments, index, today]);
  const toReview = useMemo(() => exitCandidates(garments, index, today).length, [garments, index, today]);
  const streak = wearStreak(logs, today);
  // The year in clothes, announced in December and January.
  const wrapped = useMemo(() => (['12', '01'].includes(today.slice(5, 7)) ? closetWrapped(garments, logs, wrappedYear(today), today) : null), [garments, logs, today]);

  const contentWidth = Math.min(width, 560) - 40;
  const hour = new Date().getHours();
  const greetingKey = hour < 13 ? 'today.greetingMorning' : hour < 20 ? 'today.greetingAfternoon' : 'today.greetingEvening';
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
  const showWorn = todayLog && !changing;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="label" color="textMuted">
            {longToday(locale)}
          </Txt>
          <Txt variant="title">{t(greetingKey, { name: profile.name })}</Txt>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('profile.title')} onPress={() => router.push('/profile')}>
          <Avatar name={profile.name} hue={profile.avatarHue} size={44} />
        </Pressable>
      </View>

      {sample && !storeShots ? (
        <View style={{ marginTop: -12 }}>
          <Chip label={t('common.demoBadge')} icon="bolt" tone={colors.brass} />
        </View>
      ) : null}

      {weather ? <WeatherGlance weather={weather} /> : null}

      {showWorn ? (
        <Section title={t('today.wornTitle')} action={t('today.changeOutfit')} onAction={() => setChanging(true)}>
          <OutfitFlatlay garments={pick(todayLog.garmentIds)} width={contentWidth} />
        </Section>
      ) : suggestion ? (
        <Section title={t('today.outfitTitle')}>
          <OutfitFlatlay key={suggestion.garmentIds.join()} garments={pick(suggestion.garmentIds)} width={contentWidth} />
          <ChipRow>
            {suggestion.reasons.slice(0, 3).map((r) => (
              <Chip key={r.key} label={t(`reason.${r.key}`)} icon="check" />
            ))}
          </ChipRow>
          <View style={styles.actions}>
            <Button
              label={t('today.wearThis')}
              icon="check"
              grow
              size="lg"
              onPress={() => {
                logWear(suggestion.garmentIds, today);
                setChanging(false);
                haptic.success();
                toast(t('today.wornSaved'));
              }}
            />
            <Button label={t('today.another')} icon="shuffle" variant="secondary" size="lg" onPress={shuffle} />
          </View>
        </Section>
      ) : garments.length === 0 ? (
        <EmptyState icon="scan" message={t('today.emptyCloset')} action={t('closet.emptyAction')} onAction={() => router.push('/scan')} />
      ) : (
        <NoOutfit garments={garments} unavailable={t('today.noOutfit')} />
      )}

      {garments.length === 0 ? null : (
        <Card onPress={() => router.push('/laundry')}>
          <View style={styles.cardHead}>
            <Txt variant="heading" style={{ flex: 1 }}>
              {t('today.laundryTitle')}
            </Txt>
            <Icon name="chevron" size={18} color={colors.textMuted} />
          </View>
          {laundry.basket + laundry.washing + laundry.ironing === 0 ? (
            <Txt color="textMuted">{t('today.laundryClean')}</Txt>
          ) : (
            <View style={styles.laundryRow}>
              {(['basket', 'washing', 'ironing'] as const).map((s) => (
                <View key={s} style={styles.laundryCell}>
                  <Icon name={STATUS_ICONS[s]} size={22} color={tones[s]} />
                  <Txt variant="number">{laundry[s]}</Txt>
                  <Txt variant="caption">{t(`status.${s}`)}</Txt>
                </View>
              ))}
            </View>
          )}
        </Card>
      )}

      {wrapped ? (
        <Card tone="accent" onPress={() => router.push('/wrapped')}>
          <View style={styles.cardHead}>
            <Txt variant="heading" style={{ flex: 1 }}>
              {t('wrapped.homeTitle', { year: wrapped.year })}
            </Txt>
            <Icon name="chevron" size={18} color={colors.textMuted} />
          </View>
          <Txt color="textMuted">{t('wrapped.entryBody')}</Txt>
        </Card>
      ) : null}

      {stale.length > 0 ? (
        <Section title={t('today.forgottenTitle')}>
          <Txt color="textMuted" style={{ marginTop: -6 }}>
            {t('today.forgottenBody')}
          </Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
            {stale.map((g) => {
              const last = index.last.get(g.id);
              return (
                <GarmentTile
                  key={g.id}
                  garment={g}
                  width={128}
                  showStatus={false}
                  subtitle={last ? t('common.daysAgo', { count: Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000) }) : t('garment.neverWorn')}
                />
              );
            })}
          </ScrollView>
        </Section>
      ) : null}

      {toReview > 0 ? (
        <Card tone="brass" onPress={() => router.push('/review')}>
          <View style={styles.cardHead}>
            <Txt variant="heading" style={{ flex: 1 }}>
              {t('review.entryTitle')}
            </Txt>
            <Icon name="chevron" size={18} color={colors.textMuted} />
          </View>
          <Txt color="textMuted">{t('review.entryBody', { count: toReview })}</Txt>
        </Card>
      ) : null}

      <View style={styles.footer}>
        {streak > 0 ? (
          <Txt variant="label" color="textMuted" align="center">
            {t('today.streak', { count: streak })}
          </Txt>
        ) : null}
        <Button label={t('today.planWeek')} icon="calendar" variant="ghost" onPress={() => router.push('/outfits')} />
        {garments.length > 0 ? <Button label={t('diary.open')} icon="clock" variant="ghost" onPress={() => router.push('/diary')} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  actions: { flexDirection: 'row', gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  laundryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  laundryCell: { alignItems: 'flex-start', gap: 2, flex: 1 },
  footer: { gap: 12, alignItems: 'center' },
});

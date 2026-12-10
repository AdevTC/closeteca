import { addDays, computeStyleDNA, generateOutfits, indexWears, mergeWeekPlan, midSentence, planWeek, type Garment, type Occasion, type ScoredOutfit } from '@closeteca/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { NoOutfit } from '@/components/no-outfit';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { Card, EmptyState, Field } from '@/components/ui/bits';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { Screen, Section } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { askStylist, type StylistAnswer } from '@/lib/ai';
import { haptic, toast } from '@/lib/feedback';
import { formatDate, localToday, weekdayShort, timeSeed } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { WEATHER_ICONS } from '@/lib/icons';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';
import { useForecast } from '@/lib/use-forecast';

const OCCASIONS: Occasion[] = ['everyday', 'work', 'date', 'party', 'sport', 'travel', 'formal'];

export default function OutfitsScreen() {
  const { include } = useLocalSearchParams<{ include?: string }>();
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);
  const plan = useCloset((s) => s.plan);
  const saved = useCloset((s) => s.savedOutfits);
  const trip = useCloset((s) => s.trip);
  const { saveOutfit, removeOutfit, logWear, setPlan } = useCloset.getState();
  const forecast = useForecast();
  const [occasion, setOccasion] = useState<Occasion>('everyday');
  const [seed, setSeed] = useState(17);
  const [pinned, setPinned] = useState<string | undefined>(include);
  const [prompt, setPrompt] = useState('');
  const [stylist, setStylist] = useState<StylistAnswer | null>(null);
  const [thinking, setThinking] = useState(false);

  const today = localToday();
  const weather = forecast.find((w) => w.date === today) ?? forecast[0];
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const index = useMemo(() => indexWears(logs), [logs]);
  const dna = useMemo(() => computeStyleDNA(garments), [garments]);
  const pinnedGarment = pinned ? byId.get(pinned) : undefined;
  const outfits = useMemo(
    () =>
      generateOutfits(
        garments,
        { date: today, weather, occasion, seed, lastWorn: index.last, preferredStyles: [dna.primary], include: pinnedGarment ? [pinnedGarment.id] : undefined },
        3,
      ),
    [garments, today, weather, occasion, seed, index, dna.primary, pinnedGarment],
  );
  const week = plan.filter((d) => d.date >= today && d.date <= addDays(today, 6));

  const contentWidth = Math.min(width, 560) - 40;
  const cardWidth = Math.min(contentWidth * 0.86, 420);
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
  const isSaved = (o: ScoredOutfit) => saved.some((s) => s.garmentIds.slice().sort().join() === o.garmentIds.slice().sort().join());

  const wear = (ids: string[]) => {
    logWear(ids, today);
    haptic.success();
    toast(t('today.wornSaved'));
    router.navigate('/');
  };

  const runStylist = async () => {
    if (!prompt.trim()) return;
    setThinking(true);
    try {
      setStylist(await askStylist(prompt, garments, weather, timeSeed(997), locale));
    } finally {
      setThinking(false);
    }
  };

  const makePlan = () => {
    const days = forecast.slice(0, 7).map((w) => ({ date: w.date, weather: w }));
    setPlan(mergeWeekPlan(plan, planWeek(garments, days, { seed: timeSeed(1000), lastWorn: index.last, preferredStyles: [dna.primary] }), today));
    haptic.success();
  };

  return (
    <Screen title={t('outfits.title')}>
      <View style={{ gap: 12, marginTop: -8 }}>
        <ChipRow>
          {OCCASIONS.map((o) => (
            <Chip key={o} label={t(`occasion.${o}`)} selected={occasion === o} onPress={() => setOccasion(o)} />
          ))}
        </ChipRow>
        {pinnedGarment ? (
          <View style={[styles.pinned, { backgroundColor: colors.accentSoft, borderRadius: radii.field }]}>
            <Icon name="outfits" size={18} color={colors.accent} />
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
              {t('garment.styleIt')}: {pinnedGarment.name}
            </Txt>
            <IconButton icon="close" tone="clear" label={t('common.clear')} onPress={() => setPinned(undefined)} />
          </View>
        ) : null}
      </View>

      {garments.length === 0 ? (
        <EmptyState icon="scan" message={t('today.emptyCloset')} action={t('closet.emptyAction')} onAction={() => router.push('/scan')} />
      ) : outfits.length === 0 ? (
        <NoOutfit garments={garments} unavailable={`${t('outfits.noneTitle')}. ${t('outfits.noneBody')}`} />
      ) : (
        <View style={{ gap: 14 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + 14} decelerationRate="fast" style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 20 }}>
            {outfits.map((o) => (
              <Animated.View key={o.garmentIds.join()} entering={FadeIn} style={[styles.outfitCard, { width: cardWidth, backgroundColor: colors.surface, borderRadius: radii.sheet }]}>
                <OutfitFlatlay garments={pick(o.garmentIds)} width={cardWidth - 24} />
                <View style={styles.reasons}>
                  {o.reasons.slice(0, 2).map((r) => (
                    <Chip key={r.key} label={t(`reason.${r.key}`)} icon="check" />
                  ))}
                </View>
                <View style={styles.row}>
                  <Button label={t('outfits.wear')} icon="check" grow onPress={() => wear(o.garmentIds)} />
                  <IconButton
                    icon={isSaved(o) ? 'bookmarkFill' : 'bookmark'}
                    label={t('outfits.save')}
                    onPress={() => {
                      saveOutfit(o.garmentIds, 'engine');
                      toast(t('outfits.saved'));
                    }}
                  />
                </View>
              </Animated.View>
            ))}
          </ScrollView>
          <Button label={t('outfits.shuffle')} icon="shuffle" variant="ghost" onPress={() => setSeed((s) => s + 1)} />
        </View>
      )}

      <Card tone="accent">
        <View style={styles.row}>
          <Icon name="wand" color={colors.accent} />
          <Txt variant="heading" style={{ flex: 1 }}>
            {t('outfits.aiStylist')}
          </Txt>
          <Chip label={t('common.pro')} tone={colors.brass} />
        </View>
        <Txt color="textMuted">{t('outfits.aiStylistBody')}</Txt>
        <Field value={prompt} onChangeText={setPrompt} placeholder={t('outfits.aiPlaceholder')} returnKeyType="send" onSubmitEditing={() => void runStylist()} />
        <Button label={t('outfits.generate')} icon="outfits" loading={thinking} disabled={!prompt.trim()} onPress={() => void runStylist()} />
        {stylist?.outfit ? (
          <Animated.View entering={FadeIn} style={{ gap: 10 }}>
            <Txt variant="label" color="textMuted">
              {t('outfits.occasionLabel')} {midSentence(t(`occasion.${stylist.occasion}`), locale)}
            </Txt>
            <OutfitFlatlay garments={pick(stylist.outfit.garmentIds)} width={contentWidth - 36} />
            {stylist.note ? <Txt>{stylist.note}</Txt> : null}
            <Button label={t('outfits.save')} icon="bookmark" variant="secondary" onPress={() => saveOutfit(stylist.outfit!.garmentIds, stylist.demo ? 'engine' : 'ai')} />
          </Animated.View>
        ) : null}
      </Card>

      <Section title={t('outfits.weekTitle')}>
        <Txt color="textMuted" style={{ marginTop: -6 }}>
          {t('outfits.weekBody')}
        </Txt>
        {week.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
            {week.map((day) => {
              const w = forecast.find((f) => f.date === day.date);
              return (
                <View key={day.date} style={[styles.day, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                  <View style={styles.row}>
                    <Txt variant="bodyStrong" style={{ flex: 1 }}>
                      {day.date === today ? t('common.today') : weekdayShort(day.date, locale)}
                    </Txt>
                    {day.locked ? <Icon name="luggage" size={16} color={colors.accent} /> : null}
                    {!day.locked && w ? <Icon name={WEATHER_ICONS[w.condition]} size={16} color={colors.brass} /> : null}
                    {!day.locked && w ? <Txt variant="caption">{w.tempMax}°</Txt> : null}
                  </View>
                  {day.garmentIds.length ? (
                    <OutfitFlatlay garments={pick(day.garmentIds)} width={128} interactive={false} />
                  ) : (
                    <Txt variant="caption" style={{ width: 128 }}>
                      {t('outfits.dayEmpty')}
                    </Txt>
                  )}
                </View>
              );
            })}
          </ScrollView>
        ) : null}
        <Button label={week.length ? t('outfits.replan') : t('outfits.planWeek')} icon="calendar" variant="secondary" onPress={makePlan} />
      </Section>

      <Card>
        <View style={styles.row}>
          <Icon name="luggage" color={colors.accent} />
          <Txt variant="heading" style={{ flex: 1 }}>
            {trip ? trip.place.name : t('trip.title')}
          </Txt>
        </View>
        <Txt color="textMuted">
          {trip
            ? `${t('trip.dates', { from: formatDate(trip.startDate, locale, { day: 'numeric', month: 'short' }), to: formatDate(addDays(trip.startDate, trip.plan.days.length - 1), locale, { day: 'numeric', month: 'short' }) })} · ${t('trip.packedCount', { packed: trip.packed.length, total: trip.plan.pack.length })}`
            : t('trip.cardBody')}
        </Txt>
        <Button label={trip ? t('trip.open') : t('trip.start')} icon="luggage" variant="secondary" onPress={() => router.push('/trip')} />
      </Card>

      <Section title={t('outfits.savedTitle')}>
        {saved.length === 0 ? (
          <Txt color="textMuted">{t('outfits.savedEmpty')}</Txt>
        ) : (
          <View style={styles.savedGrid}>
            {saved.map((o) => (
              <Pressable key={o.id} accessibilityRole="button" onLongPress={() => removeOutfit(o.id)} onPress={() => wear(o.garmentIds)}>
                <OutfitFlatlay garments={pick(o.garmentIds)} width={(contentWidth - 12) / 2} interactive={false} />
              </Pressable>
            ))}
          </View>
        )}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pinned: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14 },
  outfitCard: { padding: 12, gap: 12 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: { padding: 12, gap: 10 },
  savedGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});

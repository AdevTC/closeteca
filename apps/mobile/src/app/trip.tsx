import {
  addDays,
  computeStyleDNA,
  fetchTripWeather,
  packTrip,
  searchPlaces,
  TRIP_MAX_DAYS,
  tripDates,
  withoutTripDays,
  withTripDays,
  type Garment,
  type Occasion,
  type Place,
  type Trip,
  type TripWeatherDay,
} from '@closeteca/core';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { EmptyState, Field } from '@/components/ui/bits';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, ChipRow } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { formatDate, localToday, timeSeed, weekdayShort } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { STATUS_ICONS, WEATHER_ICONS } from '@/lib/icons';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const PURPOSES: Occasion[] = ['everyday', 'work', 'formal', 'sport'];

/** Where the place is, to tell apart places with the same name. */
const placeLine = (p: Place) => [p.region, p.country].filter(Boolean).join(', ');

/** Outfits for each day of a trip with the destination's weather, and the suitcase they need. */
export default function TripScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const trip = useCloset((s) => s.trip);
  const empty = useCloset((s) => s.garments.length === 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 24 }}>
        <ModalHeader mode="back" />
        {trip ? (
          <TripView trip={trip} />
        ) : (
          <>
            <View style={{ gap: 6 }}>
              <Txt variant="title">{t('trip.title')}</Txt>
              <Txt color="textMuted">{t('trip.body')}</Txt>
            </View>
            {empty ? <EmptyState icon="scan" message={t('trip.emptyCloset')} action={t('closet.emptyAction')} onAction={() => router.push('/scan')} /> : <TripForm />}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** Packs for the trip: the weather there (or last year's), then a suitcase from the closet. */
async function planTrip(garments: Garment[], place: Place, startDate: string, days: number, occasion: Occasion, packed: string[] = []): Promise<Trip> {
  const dates = tripDates(startDate, days);
  let weather: TripWeatherDay[] = [];
  try {
    weather = await fetchTripWeather(place, dates, localToday());
  } catch {
    // Offline: the suitcase follows the season instead.
  }
  const byDate = new Map(weather.map((w) => [w.date, w]));
  const plan = packTrip(
    garments,
    dates.map((date) => ({ date, weather: byDate.get(date) })),
    { occasion, seed: timeSeed(1000), preferredStyles: [computeStyleDNA(garments).primary] },
  );
  const inSuitcase = new Set(plan.pack.map((p) => p.garmentId));
  return { place, startDate, occasion, weather, plan, packed: packed.filter((id) => inSuitcase.has(id)) };
}

function TripForm() {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const today = localToday();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; places: Place[] | null }>({ query: '', places: null });
  const [place, setPlace] = useState<Place | null>(null);
  const [start, setStart] = useState(addDays(today, 1));
  const [length, setLength] = useState(4);
  const [occasion, setOccasion] = useState<Occasion>('everyday');
  const [busy, setBusy] = useState(false);
  const search = query.trim();

  useEffect(() => {
    if (place || search.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchPlaces(search, locale, controller.signal).then(
        (places) => setFound({ query: search, places }),
        () => !controller.signal.aborted && setFound({ query: search, places: null }),
      );
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, place, locale]);

  const results = found.query === search && search.length >= 2 ? found : null;

  const pack = async () => {
    if (!place) return;
    setBusy(true);
    const { garments, setTrip } = useCloset.getState();
    const trip = await planTrip(garments, place, start, length, occasion);
    setBusy(false);
    setTrip(trip);
    haptic.success();
  };

  const last = addDays(start, length - 1);
  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 10 }}>
        <Txt variant="subheading">{t('trip.destination')}</Txt>
        {place ? (
          <View style={[styles.chosen, { backgroundColor: colors.surface, borderRadius: radii.field }]}>
            <Icon name="place" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Txt variant="bodyStrong">{place.name}</Txt>
              {placeLine(place) ? (
                <Txt variant="caption" color="textMuted">
                  {placeLine(place)}
                </Txt>
              ) : null}
            </View>
            <IconButton icon="close" tone="clear" label={t('trip.change')} onPress={() => setPlace(null)} />
          </View>
        ) : (
          <>
            <Field icon="search" value={query} onChangeText={setQuery} placeholder={t('trip.searchPlaceholder')} autoCorrect={false} returnKeyType="search" />
            {results ? (
              results.places === null ? (
                <Txt color="textMuted">{t('trip.searchFailed')}</Txt>
              ) : results.places.length === 0 ? (
                <Txt color="textMuted">{t('trip.noPlaces')}</Txt>
              ) : (
                <View style={[styles.results, { backgroundColor: colors.surface, borderRadius: radii.field }]}>
                  {results.places.map((p, i) => (
                    <Pressable
                      key={`${p.latitude},${p.longitude}`}
                      accessibilityRole="button"
                      onPress={() => setPlace(p)}
                      style={({ pressed }) => [styles.result, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }, pressed && { opacity: 0.6 }]}>
                      <Icon name="place" size={18} color={colors.textMuted} />
                      <View style={{ flex: 1 }}>
                        <Txt variant="bodyStrong">{p.name}</Txt>
                        {placeLine(p) ? (
                          <Txt variant="caption" color="textMuted">
                            {placeLine(p)}
                          </Txt>
                        ) : null}
                      </View>
                    </Pressable>
                  ))}
                </View>
              )
            ) : null}
          </>
        )}
      </View>

      <View style={{ gap: 6 }}>
        <Stepper
          label={t('trip.departure')}
          value={formatDate(start, locale, { weekday: 'short', day: 'numeric', month: 'short' })}
          less={{ label: t('trip.earlier'), disabled: start <= today, onPress: () => setStart(addDays(start, -1)) }}
          more={{ label: t('trip.later'), onPress: () => setStart(addDays(start, 1)) }}
        />
        <Stepper
          label={t('trip.length')}
          value={String(length)}
          less={{ label: t('trip.fewer'), disabled: length <= 1, onPress: () => setLength(length - 1) }}
          more={{ label: t('trip.more'), disabled: length >= TRIP_MAX_DAYS, onPress: () => setLength(length + 1) }}
        />
        <Txt variant="caption" color="textMuted">
          {t('trip.dates', { from: formatDate(start, locale, { day: 'numeric', month: 'short' }), to: formatDate(last, locale, { day: 'numeric', month: 'short' }) })}
        </Txt>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="subheading">{t('trip.purpose')}</Txt>
        <ChipRow>
          {PURPOSES.map((o) => (
            <Chip key={o} label={t(`occasion.${o}`)} selected={occasion === o} onPress={() => setOccasion(o)} />
          ))}
        </ChipRow>
      </View>

      <Button label={t('trip.pack')} icon="luggage" size="lg" loading={busy} disabled={!place} onPress={() => void pack()} />
    </View>
  );
}

interface Step {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

function Stepper({ label, value, less, more }: { label: string; value: string; less: Step; more: Step }) {
  return (
    <View style={styles.stepper}>
      <Txt color="textMuted" style={{ flex: 1 }}>
        {label}
      </Txt>
      <StepButton icon="minus" step={less} />
      <Txt variant="bodyStrong" align="center" style={{ minWidth: 104 }}>
        {value}
      </Txt>
      <StepButton icon="plus" step={more} />
    </View>
  );
}

function StepButton({ icon, step }: { icon: 'minus' | 'plus'; step: Step }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={step.label}
      accessibilityState={{ disabled: !!step.disabled }}
      disabled={step.disabled}
      onPress={step.onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.stepButton, { backgroundColor: colors.surface, opacity: step.disabled ? 0.35 : pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

function TripView({ trip }: { trip: Trip }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const garments = useCloset((s) => s.garments);
  const plan = useCloset((s) => s.plan);
  const { setPlan, setTrip, togglePacked } = useCloset.getState();
  const [busy, setBusy] = useState(false);
  const byId = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);

  const days = trip.plan.days;
  const dates = days.map((d) => d.date);
  const first = dates[0]!;
  const last = dates[dates.length - 1]!;
  const weather = new Map(trip.weather.map((w) => [w.date, w]));
  const pack = trip.plan.pack.filter((p) => byId.has(p.garmentId));
  const packed = new Set(trip.packed);
  const packedCount = pack.filter((p) => packed.has(p.garmentId)).length;
  const inPlan = days.every((d) => d.garmentIds.length === 0 || plan.some((p) => p.date === d.date && p.locked && p.garmentIds.join() === d.garmentIds.join()));
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
  const short = (date: string) => formatDate(date, locale, { day: 'numeric', month: 'short' });

  const addToPlan = () => {
    setPlan(withTripDays(plan, days, trip.occasion));
    haptic.success();
    toast(t('trip.addedToPlan'));
  };

  const repack = async () => {
    setBusy(true);
    const next = await planTrip(garments, trip.place, trip.startDate, days.length, trip.occasion, trip.packed);
    setBusy(false);
    setTrip(next);
    if (inPlan) setPlan(withTripDays(useCloset.getState().plan, next.plan.days, next.occasion));
    haptic.success();
  };

  const remove = () => {
    setPlan(withoutTripDays(plan, dates));
    setTrip(null);
    toast(t('trip.removed'));
  };

  return (
    <Animated.View entering={FadeIn} style={{ gap: 24 }}>
      <View style={{ gap: 6 }}>
        <Txt variant="caption" color="textMuted">
          {t('trip.title')}
        </Txt>
        <Txt variant="title">{trip.place.name}</Txt>
        <Txt color="textMuted">
          {t('trip.dates', { from: short(first), to: short(last) })} · {t('common.days', { count: days.length })}
        </Txt>
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="subheading">{t('trip.forecastTitle')}</Txt>
        {trip.weather.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
            {dates.map((date) => {
              const w = weather.get(date);
              return (
                <View key={date} style={[styles.weatherDay, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                  <Txt variant="caption" color="textMuted">
                    {weekdayShort(date, locale)} {formatDate(date, locale, { day: 'numeric' })}
                  </Txt>
                  {w ? (
                    <>
                      <Icon name={WEATHER_ICONS[w.condition]} size={22} color={colors.brass} />
                      <Txt variant="bodyStrong">{w.tempMax}°</Txt>
                      <Txt variant="caption" color="textMuted">
                        {w.tempMin}°
                      </Txt>
                    </>
                  ) : (
                    <Txt variant="caption" color="textFaint">
                      –
                    </Txt>
                  )}
                </View>
              );
            })}
          </ScrollView>
        ) : null}
        {trip.weather.length === 0 ? (
          <Txt color="textMuted">{t('trip.noWeather')}</Txt>
        ) : trip.weather.some((w) => w.typical) ? (
          <Txt variant="caption" color="textMuted">
            {t('trip.typical')}
          </Txt>
        ) : null}
      </View>

      <View style={{ gap: 10 }}>
        <View style={styles.row}>
          <Txt variant="subheading" style={{ flex: 1 }}>
            {t('trip.suitcaseTitle')}
          </Txt>
          <Txt variant="label" color={packedCount === pack.length && pack.length > 0 ? 'success' : 'textMuted'}>
            {t('trip.packedCount', { packed: packedCount, total: pack.length })}
          </Txt>
        </View>
        <View style={[styles.list, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
          {pack.map((p, i) => {
            const g = byId.get(p.garmentId)!;
            const inside = packed.has(p.garmentId);
            const daysLabel = t('common.days', { count: p.days });
            return (
              <Pressable
                key={p.garmentId}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: inside }}
                accessibilityLabel={t('trip.markPacked', { name: g.name, days: daysLabel })}
                onPress={() => {
                  haptic.tap();
                  togglePacked(p.garmentId);
                }}
                style={({ pressed }) => [styles.item, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }, pressed && { opacity: 0.7 }]}>
                <GarmentArt garment={g} size={48} style={{ opacity: inside ? 0.45 : 1 }} />
                <View style={{ flex: 1 }}>
                  <Txt variant="bodyStrong" numberOfLines={1} color={inside ? 'textMuted' : 'text'}>
                    {g.name}
                  </Txt>
                  <Txt variant="caption" color="textMuted">
                    {daysLabel}
                  </Txt>
                </View>
                <View style={[styles.check, inside ? { backgroundColor: colors.accent, borderColor: colors.accent } : { borderColor: colors.textFaint }]}>
                  {inside ? <Icon name="check" size={16} color={colors.accentText} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        {trip.plan.washOn.map((date) => (
          <View key={date} style={[styles.note, { backgroundColor: colors.brassSoft, borderRadius: radii.field }]}>
            <Icon name={STATUS_ICONS.washing} size={18} color={colors.brass} />
            <Txt style={{ flex: 1 }}>{t('trip.washOn', { date: formatDate(date, locale, { weekday: 'long', day: 'numeric' }) })}</Txt>
          </View>
        ))}
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="subheading">{t('trip.daysTitle')}</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>
          {days.map((day) => {
            const w = weather.get(day.date);
            return (
              <View key={day.date} style={[styles.day, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
                <View style={styles.row}>
                  <Txt variant="bodyStrong" style={{ flex: 1 }}>
                    {weekdayShort(day.date, locale)} {formatDate(day.date, locale, { day: 'numeric' })}
                  </Txt>
                  {w ? <Icon name={WEATHER_ICONS[w.condition]} size={16} color={colors.brass} /> : null}
                  {w ? <Txt variant="caption">{w.tempMax}°</Txt> : null}
                </View>
                {day.garmentIds.length ? (
                  <OutfitFlatlay garments={pick(day.garmentIds)} width={140} interactive={false} />
                ) : (
                  <Txt variant="caption" style={{ width: 140 }}>
                    {t('trip.dayEmpty')}
                  </Txt>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ gap: 10 }}>
        {inPlan ? <Button label={t('trip.inPlan')} icon="check" variant="secondary" disabled /> : <Button label={t('trip.addToPlan')} icon="calendar" onPress={addToPlan} />}
        <Button label={t('trip.repack')} icon="shuffle" variant="secondary" loading={busy} onPress={() => void repack()} />
        <Button label={t('trip.remove')} icon="trash" variant="ghost" onPress={remove} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingVertical: 6 },
  results: { overflow: 'hidden' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  stepButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  weatherDay: { alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 10, minWidth: 64 },
  list: { overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  day: { padding: 12, gap: 10 },
});

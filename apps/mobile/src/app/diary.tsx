import {
  coverGarment,
  earliestDiaryMonth,
  indexWears,
  monthGrid,
  monthOf,
  monthSummary,
  sameOutfitDays,
  shiftMonth,
  slotOf,
  type Garment,
  type ISODate,
  type Slot,
  type YearMonth,
} from '@closeteca/core';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GarmentArt } from '@/components/garment-art';
import { OutfitFlatlay } from '@/components/outfit-flatlay';
import { EmptyState } from '@/components/ui/bits';
import { Button, IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { formatDate, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useCloset, useRetired } from '@/lib/store';
import { useTheme } from '@/lib/theme';

const GAP = 6;
const SLOTS: Slot[] = ['top', 'onepiece', 'bottom', 'outer', 'shoes', 'accessory'];

const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** What was worn each day, a month at a time; any past day can be logged, changed or cleared. */
export default function DiaryScreen() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);

  const today = localToday();
  const [month, setMonth] = useState<YearMonth>(monthOf(today));
  const [selected, setSelected] = useState<ISODate | null>(today);
  const contentWidth = Math.min(width, 560) - 40;
  const earliest = earliestDiaryMonth(logs, today);
  const summary = monthSummary(logs, month);

  const go = (delta: number) => {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelected(next === monthOf(today) ? today : null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, gap: 20 }}>
        <ModalHeader mode="back" />
        <View style={{ gap: 6 }}>
          <Txt variant="title">{t('diary.title')}</Txt>
          <Txt color="textMuted">{t('diary.body')}</Txt>
        </View>

        {garments.length === 0 ? (
          <EmptyState icon="closet" message={t('today.emptyCloset')} />
        ) : (
          <>
            <View style={{ gap: 12 }}>
              <View style={styles.monthRow}>
                {month > earliest ? <IconButton icon="chevronBack" label={t('diary.previousMonth')} onPress={() => go(-1)} /> : <View style={styles.navSpace} />}
                <Txt variant="heading" align="center" style={{ flex: 1 }}>
                  {capitalize(formatDate(`${month}-01`, locale, { month: 'long', year: 'numeric' }))}
                </Txt>
                {month < monthOf(today) ? <IconButton icon="chevron" label={t('diary.nextMonth')} onPress={() => go(1)} /> : <View style={styles.navSpace} />}
              </View>
              <Txt variant="label" color="textMuted" align="center">
                {t('diary.summary', { days: t('diary.days', { count: summary.days }), garments: t('diary.garments', { count: summary.garments }) })}
              </Txt>
            </View>

            <Calendar month={month} today={today} selected={selected} width={contentWidth} onSelect={setSelected} />

            {selected ? <Day key={selected} date={selected} width={contentWidth} /> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Calendar({ month, today, selected, width, onSelect }: { month: YearMonth; today: ISODate; selected: ISODate | null; width: number; onSelect: (date: ISODate) => void }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const garments = useCloset((s) => s.garments);
  const retired = useRetired();
  const logs = useCloset((s) => s.wearLogs);
  // Past days show what you wore, also garments that have since left the closet.
  const byId = new Map([...garments, ...retired].map((g) => [g.id, g]));
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const cell = Math.floor((width - GAP * 6) / 7);
  // 1 January 2024 was a Monday.
  const weekdays = Array.from({ length: 7 }, (_, i) => formatDate(`2024-01-0${i + 1}`, locale, { weekday: 'narrow' }));

  return (
    <View style={{ gap: GAP }}>
      <View style={styles.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {weekdays.map((d, i) => (
          <Txt key={i} variant="caption" color="textFaint" align="center" style={{ width: cell }}>
            {d}
          </Txt>
        ))}
      </View>
      {monthGrid(month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((date, i) => {
            if (!date) return <View key={i} style={{ width: cell, height: cell }} />;
            const worn = (byDate.get(date)?.garmentIds ?? []).map((id) => byId.get(id)).filter((g): g is Garment => !!g);
            const cover = coverGarment(worn);
            const future = date > today;
            const isSelected = date === selected;
            const day = Number(date.slice(8));
            const label = `${formatDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' })}: ${worn.length ? worn.map((g) => g.name).join(', ') : t('diary.notLogged')}`;
            return (
              <Pressable
                key={date}
                disabled={future}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected, disabled: future }}
                onPress={() => {
                  haptic.tap();
                  onSelect(date);
                }}
                style={[
                  styles.cell,
                  {
                    width: cell,
                    height: cell,
                    borderRadius: radii.small + 4,
                    backgroundColor: future ? 'transparent' : cover ? colors.garmentStage : colors.surface,
                    borderColor: isSelected ? colors.text : date === today ? colors.accent : 'transparent',
                  },
                ]}>
                {cover ? <GarmentArt garment={cover} size={cell * 0.72} /> : null}
                <Txt
                  variant="caption"
                  style={[
                    cover ? styles.cornerNumber : null,
                    { color: future ? colors.textFaint : date === today ? colors.accent : cover ? colors.textMuted : colors.text, fontSize: cover ? 10 : 13 },
                  ]}>
                  {day}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** The selected day: what was worn, or a way to log it; and the picker to change it. */
function Day({ date, width }: { date: ISODate; width: number }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const garments = useCloset((s) => s.garments);
  const retired = useRetired();
  const logs = useCloset((s) => s.wearLogs);
  const plan = useCloset((s) => s.plan);
  const { setDayWear } = useCloset.getState();
  const [editing, setEditing] = useState<string[] | null>(null);

  const today = localToday();
  const byId = new Map([...garments, ...retired].map((g) => [g.id, g]));
  const pick = (ids: string[]) => ids.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
  const log = logs.find((l) => l.date === date);
  const worn = pick(log?.garmentIds ?? []);
  const planned = pick(plan.find((d) => d.date === date)?.garmentIds ?? []);
  const repeats = sameOutfitDays(logs, date);
  const longDay = capitalize(formatDate(date, locale, { weekday: 'long', day: 'numeric', month: 'long' }));
  const shortDay = (d: ISODate) => formatDate(d, locale, { day: 'numeric', month: 'long', year: d.slice(0, 4) === date.slice(0, 4) ? undefined : 'numeric' });

  const save = (ids: string[]) => {
    setDayWear(date, ids);
    setEditing(null);
    haptic.success();
    toast(t('diary.saved'));
  };

  const remove = () =>
    confirmDestructive(t('diary.removeTitle', { date: shortDay(date) }), t('diary.removeBody'), t('diary.remove'), t('common.cancel'), () => {
      setDayWear(date, []);
      setEditing(null);
      toast(t('diary.removed'));
    });

  if (editing) return <Picker title={t('diary.pickTitle', { date: shortDay(date) })} chosen={editing} onChange={setEditing} onSave={() => save(editing)} onCancel={() => setEditing(null)} past={date < today} />;

  return (
    <View style={{ gap: 14 }}>
      <Txt variant="heading">{longDay}</Txt>
      {worn.length > 0 ? (
        <>
          <OutfitFlatlay key={worn.map((g) => g.id).join()} garments={worn} width={width} />
          {repeats.length > 0 ? (
            <View style={styles.note}>
              <Icon name="clock" size={16} color={colors.textMuted} />
              <Txt variant="label" color="textMuted" style={{ flex: 1 }}>
                {repeats.length === 1
                  ? t('diary.sameOutfitOnce', { date: shortDay(repeats[0]!) })
                  : t('diary.sameOutfitMore', { date: shortDay(repeats[0]!), count: repeats.length - 1 })}
              </Txt>
            </View>
          ) : null}
          <View style={styles.actions}>
            <Button label={t('diary.change')} icon="layers" variant="secondary" grow onPress={() => setEditing(worn.map((g) => g.id))} />
            <Button label={t('diary.remove')} icon="trash" variant="danger" grow onPress={remove} />
          </View>
        </>
      ) : (
        <>
          <Txt color="textMuted">{t('diary.nothing')}</Txt>
          {planned.length > 0 ? (
            <View style={{ gap: 10 }}>
              <Txt variant="label">{t('diary.planned')}</Txt>
              <OutfitFlatlay garments={planned} width={Math.min(width, 220)} interactive={false} />
              <Button label={t('diary.wearPlanned')} icon="check" onPress={() => save(planned.map((g) => g.id))} />
            </View>
          ) : null}
          <Button label={t('diary.logIt')} icon="plus" variant={planned.length > 0 ? 'secondary' : 'primary'} onPress={() => setEditing([])} />
        </>
      )}
    </View>
  );
}

/** Every garment by slot, the most worn first, to tick what was worn. */
function Picker({ title, chosen, onChange, onSave, onCancel, past }: { title: string; chosen: string[]; onChange: (ids: string[]) => void; onSave: () => void; onCancel: () => void; past: boolean }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const garments = useCloset((s) => s.garments);
  const logs = useCloset((s) => s.wearLogs);
  const index = indexWears(logs);
  const groups = SLOTS.map((slot) => ({
    slot,
    items: garments.filter((g) => slotOf(g.category) === slot).sort((a, b) => (index.count.get(b.id) ?? 0) - (index.count.get(a.id) ?? 0)),
  })).filter((g) => g.items.length > 0);
  const toggle = (id: string) => {
    haptic.tap();
    onChange(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Txt variant="heading">{title}</Txt>
        <Txt variant="label" color="textMuted">
          {t('diary.picked', { count: chosen.length })}
        </Txt>
      </View>
      {groups.map(({ slot, items }) => (
        <View key={slot} style={{ gap: 8 }}>
          <Txt variant="label">{t(`slot.${slot}`)}</Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
            {items.map((g) => {
              const on = chosen.includes(g.id);
              return (
                <Pressable
                  key={g.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={g.name}
                  accessibilityState={{ checked: on }}
                  onPress={() => toggle(g.id)}
                  style={styles.optionWrap}>
                  <View style={[styles.option, { borderRadius: radii.tile, backgroundColor: colors.garmentStage, borderColor: on ? colors.accent : 'transparent' }]}>
                    <GarmentArt garment={g} size={64} />
                    {on ? (
                      <View style={[styles.tick, { backgroundColor: colors.accent }]}>
                        <Icon name="check" size={12} color={colors.accentText} />
                      </View>
                    ) : null}
                  </View>
                  <Txt variant="caption" numberOfLines={2} color={on ? 'text' : 'textMuted'}>
                    {g.name}
                  </Txt>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ))}
      {past ? (
        <Txt variant="caption" color="textMuted">
          {t('diary.pastNote')}
        </Txt>
      ) : null}
      <View style={styles.actions}>
        <Button label={t('common.cancel')} variant="ghost" grow onPress={onCancel} />
        <Button label={t('diary.save')} icon="check" grow disabled={chosen.length === 0} onPress={onSave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  navSpace: { width: 40, height: 40 },
  week: { flexDirection: 'row', gap: GAP },
  cell: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, overflow: 'hidden' },
  cornerNumber: { position: 'absolute', top: 2, left: 5 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
  optionWrap: { width: 84, gap: 4 },
  option: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  tick: { position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

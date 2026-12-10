import {
  computeStyleDNA,
  DEFAULT_REMINDER_PREFS,
  fixedForDay,
  indexWears,
  keepPins,
  laundrySummary,
  outfitForDay,
  planReminders,
  REMINDER_KINDS,
  reminderTime,
  reminderTimes as validTimes,
  announcesNextDay,
  type DayPin,
  type PlannedReminder,
  type ReminderKind,
  type ReminderPrefs,
  type ReminderTimes,
} from '@closeteca/core';
import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { weatherAdviceKey } from '@/components/weather-glance';

import { localToday } from './format';
import { i18n } from './i18n';
import { askPermission, ensureChannels, onPermissionGranted, pushSupported, REMINDER_CHANNEL } from './notifications';
import { useCloset } from './store';
import { loadForecast } from './use-forecast';

// Local reminders: the phone shows them by itself, so they work in demo mode, as a guest and
// offline. Every time the closet, the plan or the preferences change (and when the app comes and
// goes) they're planned again from scratch, so they always say what's true now.

const IDS: Record<ReminderKind, string> = { laundry: 'closeteca-reminder-laundry', outfit: 'closeteca-reminder-outfit' };

export const remindersSupported = pushSupported;

export const reminderPrefs = (s = useCloset.getState()): ReminderPrefs => s.settings.reminders ?? DEFAULT_REMINDER_PREFS;
export const reminderTimes = (s = useCloset.getState()): ReminderTimes => validTimes(s.settings.reminderTimes);

function joinNames(names: string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')}${i18n.t('reminders.and')}${names.at(-1)}`;
}

/** The title, body and destination of one reminder; for outfits, also the outfit it announces. */
function compose(r: PlannedReminder, pins: DayPin[]): { title: string; body: string; url: string; pin?: DayPin } {
  if (r.kind === 'laundry') {
    return { title: i18n.t('reminders.laundryTitle', { count: r.count }), body: i18n.t('reminders.laundryBody'), url: '/laundry' };
  }
  const s = useCloset.getState();
  const weather = r.weather!;
  const day = r.day ?? r.date;
  const range = i18n.t('weather.range', { min: weather.tempMin, max: weather.tempMax });
  const ctx = { date: day, weather, seed: s.todaySeed, lastWorn: indexWears(s.wearLogs).last, preferredStyles: [computeStyleDNA(s.garments).primary] };
  const outfit = outfitForDay(s.garments, ctx, fixedForDay(day, s.plan, pins, s.shuffledOn));
  // The evening before, it's about tomorrow.
  const title = i18n.t(announcesNextDay(r.at) ? `reminders.outfitEve_${r.alert!}` : `reminders.outfit_${r.alert!}`);
  if (!outfit) return { title, body: `${i18n.t(weatherAdviceKey(weather))} ${range}`, url: '/' };
  const byId = new Map(s.garments.map((g) => [g.id, g.name]));
  const names = outfit.garmentIds.map((id) => byId.get(id)).filter((n): n is string => !!n);
  return { title, body: `${joinNames(names)}. ${range}`, url: '/', pin: { date: day, garmentIds: outfit.garmentIds } };
}

async function cancelAll(): Promise<void> {
  await Promise.all(REMINDER_KINDS.map((k) => Notifications.cancelScheduledNotificationAsync(IDS[k]).catch(() => {})));
}

async function reschedule(): Promise<void> {
  const permission = await Notifications.getPermissionsAsync();
  if (permission.status !== 'granted') return cancelAll();

  const forecast = await loadForecast().catch(() => []);
  const s = useCloset.getState();
  const now = new Date();
  const today = localToday(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const times = reminderTimes(s);
  const { reminders, log } = planReminders({
    today,
    now: minutes,
    prefs: reminderPrefs(s),
    basket: laundrySummary(s.garments).basket,
    forecast,
    log: s.reminderLog,
    times,
  });

  await ensureChannels();
  const outfit = reminders.find((r) => r.kind === 'outfit');
  let pins = keepPins(s.dayPins, today, minutes, outfit?.day, times.outfit);
  for (const kind of REMINDER_KINDS) {
    const r = reminders.find((x) => x.kind === kind);
    if (!r) {
      await Notifications.cancelScheduledNotificationAsync(IDS[kind]).catch(() => {});
      continue;
    }
    const content = compose(r, pins);
    if (content.pin) pins = [...pins.filter((p) => p.date !== content.pin!.date), content.pin];
    // The same identifier replaces what was scheduled before.
    await Notifications.scheduleNotificationAsync({
      identifier: IDS[kind],
      content: { title: content.title, body: content.body, data: { url: content.url }, sound: 'default' },
      trigger: { type: SchedulableTriggerInputTypes.DATE, date: reminderTime(r), channelId: REMINDER_CHANNEL },
    });
  }
  useCloset.getState().setReminderState(log, pins);
}

let queue: Promise<void> = Promise.resolve();
/** Plans the reminders again; calls never overlap. */
export function rescheduleReminders(): Promise<void> {
  if (!remindersSupported) return Promise.resolve();
  queue = queue.then(reschedule).catch((e) => console.warn('[reminders] failed', e));
  return queue;
}

/** Turns one kind on or off; turning on asks for permission first. False if the phone said no. */
export async function setReminder(kind: ReminderKind, on: boolean): Promise<boolean> {
  if (on && !(await askPermission())) return false;
  useCloset.getState().setReminderPrefs({ ...reminderPrefs(), [kind]: on });
  return true;
}

/** Moves one reminder to the next time on offer, earlier or later. */
export function setReminderTime(kind: ReminderKind, at: number): void {
  useCloset.getState().setReminderTimes({ ...reminderTimes(), [kind]: at });
}

/** Root layout: keeps the reminders in step with the closet, the plan and the clock. */
export function useReminderEngine(): void {
  useEffect(() => {
    if (!remindersSupported) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void rescheduleReminders(), 1500);
    };
    void rescheduleReminders();
    const unsubscribe = useCloset.subscribe((s, prev) => {
      if (
        s.garments !== prev.garments ||
        s.plan !== prev.plan ||
        s.wearLogs !== prev.wearLogs ||
        s.todaySeed !== prev.todaySeed ||
        s.settings.reminders !== prev.settings.reminders ||
        s.settings.reminderTimes !== prev.settings.reminderTimes
      )
        soon();
    });
    // The language may change without the setting (the phone's, with "System").
    i18n.on('languageChanged', soon);
    // Coming back (a new day, a changed setting) and leaving (the latest state) both re-plan.
    // Leaving can't wait: the phone may pause the app right after.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') soon();
      else if (state === 'background') void rescheduleReminders();
    });
    const permission = onPermissionGranted(soon);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      i18n.off('languageChanged', soon);
      appState.remove();
      permission();
    };
  }, []);
}

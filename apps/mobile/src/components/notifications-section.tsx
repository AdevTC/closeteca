import {
  announcesNextDay,
  DEFAULT_PUSH_PREFS,
  LAUNDRY_EVERY_DAYS,
  LAUNDRY_THRESHOLD,
  PUSH_CATEGORIES,
  REMINDER_KINDS,
  REMINDER_TIME_OPTIONS,
  reminderTimes,
  stepReminderTime,
  type PushCategory,
  type ReminderKind,
} from '@closeteca/core';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { haptic, toast } from '@/lib/feedback';
import { formatClock } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { disablePush, enablePush, pushSupported, usePermission, usePushState } from '@/lib/notifications';
import { reminderPrefs, setReminder, setReminderTime } from '@/lib/reminders';
import { useCloset } from '@/lib/store';
import { isDemoMode } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

import { Toggle } from './ui/bits';
import { Button } from './ui/button';
import { Icon } from './ui/icon';
import { Section } from './ui/screen';
import { Txt } from './ui/text';

/**
 * Reminders on this phone (any mode), and for signed-in accounts which social activity reaches
 * their phones. On the web only the activity preferences apply.
 */
export function NotificationsSection() {
  const { t } = useI18n();
  const account = useCloset((s) => s.account);
  const live = !isDemoMode && !!account;
  const permission = usePermission();
  if (!pushSupported && !live) return null;

  return (
    <Section title={t('notifications.title')}>
      {permission === 'denied' ? (
        <View style={{ gap: 8 }}>
          <Txt variant="caption">{t('notifications.denied')}</Txt>
          <Button label={t('notifications.openSettings')} variant="secondary" size="sm" onPress={() => void Linking.openSettings()} style={{ alignSelf: 'flex-start' }} />
        </View>
      ) : null}
      {pushSupported ? <Reminders granted={permission === 'granted'} blocked={permission === 'denied'} /> : null}
      {live ? <SocialPush /> : null}
    </Section>
  );
}

function Reminders({ granted, blocked }: { granted: boolean; blocked: boolean }) {
  const { t, locale } = useI18n();
  const prefs = useCloset((s) => reminderPrefs(s));
  const at = reminderTimes(useCloset((s) => s.settings.reminderTimes));
  const [busy, setBusy] = useState<ReminderKind | null>(null);
  const toggle = (kind: ReminderKind, on: boolean) => {
    setBusy(kind);
    setReminder(kind, on)
      .then((ok) => (ok ? on && haptic.success() : toast(t('notifications.denied'))))
      .catch(() => toast(t('notifications.failed')))
      .finally(() => setBusy(null));
  };
  const hints: Record<ReminderKind, string> = {
    laundry: t('reminders.laundryHint', { count: LAUNDRY_THRESHOLD, time: formatClock(at.laundry, locale), days: LAUNDRY_EVERY_DAYS }),
    outfit: t(announcesNextDay(at.outfit) ? 'reminders.outfitEveHint' : 'reminders.outfitHint', { time: formatClock(at.outfit, locale) }),
  };

  return (
    <View style={{ gap: 12 }}>
      <Txt variant="label" color="textMuted">
        {t('reminders.title')}
      </Txt>
      {REMINDER_KINDS.map((kind) => (
        <View key={kind} style={{ gap: 10 }}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{t(`reminders.${kind}`)}</Txt>
              <Txt variant="caption">{hints[kind]}</Txt>
            </View>
            <Toggle value={granted && prefs[kind]} disabled={blocked || busy !== null} onValueChange={(v) => toggle(kind, v)} label={t(`reminders.${kind}`)} />
          </View>
          {granted && prefs[kind] ? <TimeStepper kind={kind} at={at[kind]} label={t('reminders.time', { name: t(`reminders.${kind}`) })} /> : null}
        </View>
      ))}
    </View>
  );
}

/** "‹ 7:30 ›": steps through the times on offer; a screen reader swipes up or down. */
function TimeStepper({ kind, at, label }: { kind: ReminderKind; at: number; label: string }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const options = REMINDER_TIME_OPTIONS[kind];
  const move = (step: 1 | -1) => {
    const next = stepReminderTime(kind, at, step);
    if (next === at) return;
    haptic.tap();
    setReminderTime(kind, next);
  };
  const arrow = (step: 1 | -1) => {
    const edge = step === 1 ? at === options.at(-1) : at === options[0];
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(step === 1 ? 'reminders.later' : 'reminders.earlier')}
        accessibilityState={{ disabled: edge }}
        disabled={edge}
        hitSlop={6}
        onPress={() => move(step)}
        style={({ pressed }) => [styles.arrow, { borderRadius: radii.chip, opacity: edge ? 0.3 : pressed ? 0.6 : 1 }]}>
        <Icon name={step === 1 ? 'chevron' : 'chevronBack'} size={16} color={colors.text} />
      </Pressable>
    );
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: formatClock(at, locale) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => move(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={[styles.stepper, { backgroundColor: colors.surfaceHigh, borderRadius: radii.chip }]}>
      {arrow(-1)}
      <Txt variant="bodyStrong" style={styles.clock}>
        {formatClock(at, locale)}
      </Txt>
      {arrow(1)}
    </View>
  );
}

function SocialPush() {
  const { t } = useI18n();
  const prefs = useCloset((s) => s.profile.pushPrefs) ?? DEFAULT_PUSH_PREFS;
  const updateProfile = useCloset((s) => s.updateProfile);
  const state = usePushState();
  const [busy, setBusy] = useState(false);

  const setDevice = (on: boolean) => {
    setBusy(true);
    (on ? enablePush() : disablePush().then(() => 'off' as const))
      .then((result) => {
        if (result === 'on') haptic.success();
        else if (result === 'denied') toast(t('notifications.denied'));
        else if (result === 'unavailable') toast(t('notifications.unavailable'));
      })
      .catch(() => toast(t('notifications.failed')))
      .finally(() => setBusy(false));
  };
  const setCategory = (c: PushCategory, on: boolean) => updateProfile({ pushPrefs: { ...prefs, [c]: on } });

  return (
    <View style={{ gap: 12 }}>
      <Txt variant="label" color="textMuted">
        {t('activity.title')}
      </Txt>
      {state === 'unsupported' ? (
        <Txt variant="caption">{t('notifications.webOnly')}</Txt>
      ) : (
        <View style={{ gap: 8 }}>
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="bodyStrong">{t('notifications.device')}</Txt>
              <Txt variant="caption">{t('notifications.deviceHint')}</Txt>
            </View>
            <Toggle value={state === 'on'} disabled={busy || state === 'denied' || state === 'unavailable'} onValueChange={setDevice} label={t('notifications.device')} />
          </View>
          {state === 'unavailable' ? <Txt variant="caption">{t('notifications.unavailable')}</Txt> : null}
        </View>
      )}
      {PUSH_CATEGORIES.map((c) => (
        <View key={c} style={styles.row}>
          <Txt style={{ flex: 1 }}>{t(`notifications.category_${c}`)}</Txt>
          <Toggle value={prefs[c]} onValueChange={(v) => setCategory(c, v)} label={t(`notifications.category_${c}`)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', padding: 4 },
  arrow: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  clock: { minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

import { DEFAULT_PUSH_PREFS, LAUNDRY_AT, LAUNDRY_EVERY_DAYS, LAUNDRY_THRESHOLD, OUTFIT_AT, PUSH_CATEGORIES, REMINDER_KINDS, type PushCategory, type ReminderKind } from '@vaultrobe/core';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { haptic, toast } from '@/lib/feedback';
import { formatClock } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { disablePush, enablePush, pushSupported, usePermission, usePushState } from '@/lib/notifications';
import { reminderPrefs, setReminder } from '@/lib/reminders';
import { useVault } from '@/lib/store';
import { isDemoMode } from '@/lib/supabase';

import { Toggle } from './ui/bits';
import { Button } from './ui/button';
import { Section } from './ui/screen';
import { Txt } from './ui/text';

/**
 * Reminders on this phone (any mode), and for signed-in accounts which social activity reaches
 * their phones. On the web only the activity preferences apply.
 */
export function NotificationsSection() {
  const { t } = useI18n();
  const account = useVault((s) => s.account);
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
  const prefs = useVault((s) => reminderPrefs(s));
  const [busy, setBusy] = useState<ReminderKind | null>(null);
  const toggle = (kind: ReminderKind, on: boolean) => {
    setBusy(kind);
    setReminder(kind, on)
      .then((ok) => (ok ? on && haptic.success() : toast(t('notifications.denied'))))
      .catch(() => toast(t('notifications.failed')))
      .finally(() => setBusy(null));
  };
  const hints: Record<ReminderKind, string> = {
    laundry: t('reminders.laundryHint', { count: LAUNDRY_THRESHOLD, time: formatClock(LAUNDRY_AT, locale), days: LAUNDRY_EVERY_DAYS }),
    outfit: t('reminders.outfitHint', { time: formatClock(OUTFIT_AT, locale) }),
  };

  return (
    <View style={{ gap: 12 }}>
      <Txt variant="label" color="textMuted">
        {t('reminders.title')}
      </Txt>
      {REMINDER_KINDS.map((kind) => (
        <View key={kind} style={styles.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="bodyStrong">{t(`reminders.${kind}`)}</Txt>
            <Txt variant="caption">{hints[kind]}</Txt>
          </View>
          <Toggle value={granted && prefs[kind]} disabled={blocked || busy !== null} onValueChange={(v) => toggle(kind, v)} label={t(`reminders.${kind}`)} />
        </View>
      ))}
    </View>
  );
}

function SocialPush() {
  const { t } = useI18n();
  const prefs = useVault((s) => s.profile.pushPrefs) ?? DEFAULT_PUSH_PREFS;
  const updateProfile = useVault((s) => s.updateProfile);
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
});

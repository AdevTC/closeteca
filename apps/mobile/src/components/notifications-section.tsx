import { DEFAULT_PUSH_PREFS, PUSH_CATEGORIES, type PushCategory } from '@vaultrobe/core';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { disablePush, enablePush, usePushState } from '@/lib/notifications';
import { useVault } from '@/lib/store';
import { isDemoMode } from '@/lib/supabase';

import { Toggle } from './ui/bits';
import { Button } from './ui/button';
import { Section } from './ui/screen';
import { Txt } from './ui/text';

/** This phone on or off, and which kinds of activity reach any of your phones. Signed in only. */
export function NotificationsSection() {
  const { t } = useI18n();
  const account = useVault((s) => s.account);
  const prefs = useVault((s) => s.profile.pushPrefs) ?? DEFAULT_PUSH_PREFS;
  const updateProfile = useVault((s) => s.updateProfile);
  const state = usePushState();
  const [busy, setBusy] = useState(false);
  if (isDemoMode || !account) return null;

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
    <Section title={t('notifications.title')}>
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
          {state === 'denied' ? (
            <>
              <Txt variant="caption">{t('notifications.denied')}</Txt>
              <Button label={t('notifications.openSettings')} variant="secondary" size="sm" onPress={() => void Linking.openSettings()} style={{ alignSelf: 'flex-start' }} />
            </>
          ) : state === 'unavailable' ? (
            <Txt variant="caption">{t('notifications.unavailable')}</Txt>
          ) : null}
        </View>
      )}
      {PUSH_CATEGORIES.map((c) => (
        <View key={c} style={styles.row}>
          <Txt style={{ flex: 1 }}>{t(`notifications.category_${c}`)}</Txt>
          <Toggle value={prefs[c]} onValueChange={(v) => setCategory(c, v)} label={t(`notifications.category_${c}`)} />
        </View>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

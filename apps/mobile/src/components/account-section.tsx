import { normalizeOutbox, pendingCount, profileUrl, type Visibility } from '@closeteca/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { deleteAccount, pendingChanges, signOut } from '@/lib/auth';
import { exportMyData } from '@/lib/export';
import { confirmDestructive, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { shareLink } from '@/lib/share';
import { useCloset } from '@/lib/store';
import { isDemoMode } from '@/lib/supabase';
import { syncNow, useSyncStatus } from '@/lib/sync';
import { useTheme } from '@/lib/theme';

import { Card, Toggle } from './ui/bits';
import { Button } from './ui/button';
import { Icon } from './ui/icon';
import { Section } from './ui/screen';
import { Segmented } from './ui/segmented';
import { Txt } from './ui/text';

/** Sign-in state, sync health, your data and the account's way out (sign out, delete). */
export function AccountSection() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const account = useCloset((s) => s.account);
  const guest = useCloset((s) => s.guest);
  const pending = useCloset((s) => pendingCount(normalizeOutbox(s.outbox)));
  const lastSyncedAt = useCloset((s) => s.lastSyncedAt);
  const status = useSyncStatus((s) => s.status);
  const [busy, setBusy] = useState<'out' | 'delete' | 'export' | null>(null);

  if (isDemoMode) {
    return (
      <Card>
        <Txt variant="subheading">{t('account.demoTitle')}</Txt>
        <Txt color="textMuted">{t('account.demoBody')}</Txt>
      </Card>
    );
  }

  if (!account) {
    return (
      <Card tone="accent">
        <Txt variant="subheading">{t(guest ? 'account.guestTitle' : 'account.title')}</Txt>
        <Txt>{t('account.guestBody')}</Txt>
        <Button label={t('account.guestAction')} onPress={() => router.push('/welcome')} />
      </Card>
    );
  }

  const time = lastSyncedAt ? new Date(lastSyncedAt).toLocaleTimeString(locale === 'es' ? 'es-ES' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : null;
  const line =
    status === 'syncing'
      ? { icon: 'sync' as const, text: t('account.syncing'), color: colors.textMuted }
      : status === 'offline'
        ? { icon: 'cloudOff' as const, text: t('account.offline'), color: colors.textMuted }
        : status === 'error'
          ? { icon: 'cloudOff' as const, text: t('account.syncError'), color: colors.danger }
          : pending > 0
            ? { icon: 'sync' as const, text: t('account.pending', { count: pending }), color: colors.textMuted }
            : { icon: 'cloud' as const, text: time ? t('account.syncedAt', { time }) : t('account.synced'), color: colors.success };

  const doSignOut = () => {
    const unsent = pendingChanges();
    const body = unsent > 0 ? `${t('account.signOutBody')}\n\n${t('account.signOutPending', { count: unsent })}` : t('account.signOutBody');
    confirmDestructive(t('account.signOut'), body, t('account.signOut'), t('common.cancel'), () => {
      setBusy('out');
      void signOut().finally(() => setBusy(null));
    });
  };

  const doExport = () => {
    setBusy('export');
    // Unsent changes go up first, so the file has everything you see.
    syncNow()
      .catch(() => undefined)
      .then(exportMyData)
      .then(() => toast(t('account.exportReady')))
      .catch(() => toast(t('account.exportFailed')))
      .finally(() => setBusy(null));
  };

  const doDelete = () =>
    confirmDestructive(t('account.deleteAccount'), t('account.deleteAccountBody'), t('account.deleteConfirm'), t('common.cancel'), () => {
      setBusy('delete');
      deleteAccount()
        .then(() => toast(t('account.deleted')))
        .catch(() => toast(t('account.deleteFailed')))
        .finally(() => setBusy(null));
    });

  return (
    <Section title={t('account.title')}>
      <View style={{ gap: 6 }}>
        <Txt>{t('account.signedInAs', { email: account.email ?? '' })}</Txt>
        <View style={styles.row} accessibilityLiveRegion="polite">
          <Icon name={line.icon} size={16} color={line.color} />
          <Txt variant="label" style={{ color: line.color, flex: 1 }}>
            {line.text}
          </Txt>
        </View>
      </View>
      <View style={styles.row}>
        <Button label={t('account.syncNow')} icon="sync" variant="secondary" size="sm" loading={status === 'syncing'} onPress={() => void syncNow()} />
        <Button label={t('account.signOut')} icon="logout" variant="ghost" size="sm" loading={busy === 'out'} onPress={doSignOut} />
      </View>
      <View style={{ gap: 8 }}>
        <Button label={t('account.export')} icon="download" variant="secondary" size="sm" loading={busy === 'export'} onPress={doExport} style={{ alignSelf: 'flex-start' }} />
        <Txt variant="caption">{t('account.exportBody')}</Txt>
      </View>
      <Button label={t('account.deleteAccount')} variant="danger" size="sm" loading={busy === 'delete'} onPress={doDelete} style={{ alignSelf: 'flex-start' }} />
    </Section>
  );
}

/** Who can follow me and who sees new garments. Synced with the rest of the profile. */
export function PrivacySection() {
  const { t } = useI18n();
  const account = useCloset((s) => s.account);
  const profile = useCloset((s) => s.profile);
  const updateProfile = useCloset((s) => s.updateProfile);
  if (isDemoMode || !account) return null;
  const isPrivate = profile.isPrivate ?? true;
  const url = profileUrl(profile.handle);

  return (
    <Section title={t('social.privacy')}>
      <View style={styles.switchRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{t('social.privateAccount')}</Txt>
          <Txt variant="caption">{t('social.privateAccountHint')}</Txt>
        </View>
        <Toggle value={isPrivate} onValueChange={(v) => updateProfile({ isPrivate: v })} label={t('social.privateAccount')} />
      </View>
      <View style={{ gap: 8 }}>
        <Txt variant="bodyStrong">{t('social.newGarmentsVisibility')}</Txt>
        <Segmented<Visibility>
          value={profile.closetVisibility ?? 'friends'}
          onChange={(closetVisibility) => updateProfile({ closetVisibility })}
          options={[
            { value: 'private', label: t('garment.visibilityPrivate') },
            { value: 'friends', label: t('garment.visibilityFriends') },
            { value: 'public', label: t('garment.visibilityPublic') },
          ]}
        />
        <Txt variant="caption">{t('social.newGarmentsHint')}</Txt>
      </View>
      <Button label={t('social.shareProfile')} icon="share" variant="secondary" size="sm" onPress={() => void shareLink(t('social.inviteMessage', { url }), url)} style={{ alignSelf: 'flex-start' }} />
    </Section>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
});

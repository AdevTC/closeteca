import { addDays, groupByRecency, type ActivityItem } from '@vaultrobe/core';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { formatDateTime, formatTime, localDay, localToday } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { markActivityRead, refreshActivity, useActivityLoader, useActivityView } from '@/lib/activity';
import { enablePush, usePushState } from '@/lib/notifications';
import { answerFollowRequest, useSocialMode, type SocialMode } from '@/lib/social';
import { useTheme } from '@/lib/theme';

/** Requests, new followers, comments, likes, questions and answers, newest first. */
export default function ActivityScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const mode = useSocialMode();
  const view = useActivityView(mode);
  useActivityLoader(mode);

  // Seeing the list clears its badge.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => void markActivityRead(mode).catch(() => {}), 1500);
      return () => clearTimeout(timer);
    }, [mode]),
  );

  const today = localToday();
  const groups = groupByRecency(view.items, today, localDay);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 18 }}>
        <ModalHeader mode="back" title={t('activity.title')} />
        {mode === 'live' ? <PushPrompt /> : null}
        {view.status === 'loading' && view.items.length === 0 ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
        ) : view.status === 'error' && view.items.length === 0 ? (
          <EmptyState icon="cloudOff" message={t('social.loadFailed')} action={t('social.retry')} onAction={() => void refreshActivity().catch(() => {})} />
        ) : groups.length === 0 ? (
          <EmptyState icon="bell" message={t('activity.empty')} />
        ) : (
          groups.map((g) => (
            <View key={g.group} style={{ gap: 4 }}>
              <Txt variant="label" color="textMuted" style={{ marginBottom: 4 }}>
                {t(`activity.${g.group}`)}
              </Txt>
              {g.items.map((item) => (
                <Row key={item.id} item={item} mode={mode} today={today} />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function Row({ item, mode, today }: { item: ActivityItem; mode: SocialMode; today: string }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const text = t(`activity.text_${item.kind}`, { name: item.actor.name, subject: item.subject ?? '' });
  // Under "Today" and "Yesterday" the heading already says the day.
  const day = localDay(item.createdAt);
  const when = day === today || day === addDays(today, -1) ? formatTime(item.createdAt, locale) : formatDateTime(item.createdAt, locale);
  const answer = (accept: boolean) => {
    setBusy(accept ? 'yes' : 'no');
    answerFollowRequest(item.actor.id, accept)
      .then(() => {
        haptic.tap();
        return refreshActivity();
      })
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(null));
  };

  // The request buttons sit outside the pressable row: a button can't hold buttons.
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.read ? text : `${text}. ${t('activity.unread')}`}
        onPress={() => router.push(item.path as Href)}
        style={({ pressed }) => [styles.row, { borderRadius: radii.tile, backgroundColor: pressed ? colors.surface : 'transparent' }]}>
        <Avatar name={item.actor.name} hue={item.actor.avatarHue} size={AVATAR} />
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant={item.read ? 'body' : 'bodyStrong'}>{text}</Txt>
          {item.preview ? (
            <Txt color="textMuted" numberOfLines={2}>
              {item.preview}
            </Txt>
          ) : null}
          <Txt variant="caption">{when}</Txt>
        </View>
        {item.read ? null : <View accessibilityElementsHidden style={[styles.dot, { backgroundColor: colors.accent }]} />}
      </Pressable>
      {item.kind === 'follow_request' && mode === 'live' ? (
        <View style={styles.actions}>
          <Button label={t('social.approve')} size="sm" loading={busy === 'yes'} disabled={busy !== null} onPress={() => answer(true)} />
          <Button label={t('social.decline')} variant="ghost" size="sm" loading={busy === 'no'} disabled={busy !== null} onPress={() => answer(false)} />
        </View>
      ) : null}
    </View>
  );
}

/** Invites to turn on notifications on this phone, while they're off and can still be asked for. */
function PushPrompt() {
  const { t } = useI18n();
  const state = usePushState();
  const [busy, setBusy] = useState(false);
  if (state !== 'off') return null;
  const enable = () => {
    setBusy(true);
    enablePush()
      .then((result) => {
        if (result === 'on') {
          haptic.success();
          toast(t('notifications.enabled'));
        } else if (result === 'denied') toast(t('notifications.denied'));
        else if (result === 'unavailable') toast(t('notifications.unavailable'));
      })
      .catch(() => toast(t('notifications.failed')))
      .finally(() => setBusy(false));
  };
  return (
    <Card tone="accent" style={{ gap: 8 }}>
      <Txt variant="bodyStrong">{t('activity.pushPromptTitle')}</Txt>
      <Txt color="textMuted">{t('activity.pushPromptBody')}</Txt>
      <Button label={t('activity.pushPromptAction')} icon="bell" size="sm" loading={busy} onPress={enable} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}

const AVATAR = 44;
const GAP = 12;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: GAP, paddingVertical: 10, paddingHorizontal: 8, marginHorizontal: -8 },
  actions: { flexDirection: 'row', gap: 8, marginLeft: AVATAR + GAP, marginTop: -4, marginBottom: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 },
});

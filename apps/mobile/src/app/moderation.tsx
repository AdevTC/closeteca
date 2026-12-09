import { REPORT_REASONS, type ModerationCase, type ReportReason } from '@closeteca/core';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Deadline, useNow } from '@/components/moderation/deadline';
import { Avatar, Card, EmptyState } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader } from '@/components/ui/screen';
import { Segmented } from '@/components/ui/segmented';
import { Txt } from '@/components/ui/text';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { formatDateTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { liftSuspension, loadModeration, useModeration, useModerationLoader, type SuspendedAccount } from '@/lib/moderation';
import { useCloset } from '@/lib/store';
import { useTheme } from '@/lib/theme';

type Tab = 'pending' | 'suspended';

/** The moderators' queue: every open case, the closest to its 24-hour deadline first. */
export default function ModerationScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const signedIn = useCloset((s) => s.account !== null);
  const status = useModeration((s) => s.status);
  const cases = useModeration((s) => s.cases);
  const suspended = useModeration((s) => s.suspended);
  const [tab, setTab] = useState<Tab>('pending');
  const now = useNow();
  useModerationLoader(signedIn);

  const body = () => {
    if (!signedIn || status === 'forbidden') return <EmptyState icon="shield" message={t('moderation.forbidden')} />;
    if (status === 'idle' || status === 'loading') return <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />;
    if (status === 'error' && cases.length === 0 && suspended.length === 0) {
      return <EmptyState icon="cloudOff" message={t('moderation.loadFailed')} action={t('common.retry')} onAction={() => void loadModeration().catch(() => {})} />;
    }
    if (tab === 'pending') {
      return cases.length === 0 ? (
        <EmptyState icon="shield" message={t('moderation.queueEmpty')} />
      ) : (
        <View style={{ gap: 12 }}>
          {cases.map((c) => (
            <CaseCard key={c.key} c={c} now={now} />
          ))}
        </View>
      );
    }
    return suspended.length === 0 ? (
      <EmptyState icon="shield" message={t('moderation.suspendedEmpty')} />
    ) : (
      <View style={{ gap: 10 }}>
        {suspended.map((p) => (
          <SuspendedRow key={p.id} person={p} />
        ))}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 18 }}>
        <ModalHeader mode="back" title={t('moderation.title')} />
        {status === 'forbidden' || !signedIn ? null : (
          <>
            <Txt color="textMuted" style={{ marginTop: -6 }}>
              {t('moderation.slaHint')}
            </Txt>
            <Segmented<Tab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'pending', label: t('moderation.pending'), count: cases.length || undefined },
                { value: 'suspended', label: t('moderation.suspended'), count: suspended.length || undefined },
              ]}
            />
          </>
        )}
        {body()}
      </ScrollView>
    </View>
  );
}

function CaseCard({ c, now }: { c: ModerationCase; now: Date }) {
  const { t } = useI18n();
  const first = c.reports[0]!;
  return (
    <Card onPress={() => router.push({ pathname: '/moderation/[id]', params: { id: first.id } })} style={{ gap: 10 }}>
      <View style={styles.between}>
        <Deadline reportedAt={first.createdAt} now={now} />
        <Txt variant="label" color="textMuted">
          {t('moderation.reports', { count: c.reports.length })}
        </Txt>
      </View>
      <Txt variant="bodyStrong" numberOfLines={3} color={c.contentExists ? undefined : 'textMuted'}>
        {c.content || '—'}
      </Txt>
      <Txt variant="caption" numberOfLines={2}>
        {c.person ? t('moderation.caseBy', { target: t(`moderation.target_${c.target}`), handle: c.person.handle }) : t(`moderation.target_${c.target}`)}.{' '}
        {c.reasons.map((r) => t(`social.reportReason_${r}`)).join(', ')}
      </Txt>
    </Card>
  );
}

function SuspendedRow({ person }: { person: SuspendedAccount }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const [busy, setBusy] = useState(false);
  const lift = () =>
    confirmDestructive(t('moderation.liftTitle', { handle: person.handle }), t('moderation.liftBody'), t('moderation.lift'), t('common.cancel'), () => {
      setBusy(true);
      liftSuspension(person.id)
        .then(() => {
          haptic.success();
          toast(t('moderation.lifted'));
        })
        .catch(() => toast(t('moderation.failed')))
        .finally(() => setBusy(false));
    });
  return (
    <View style={[styles.suspended, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
      <View style={styles.who}>
        <Avatar name={person.name} hue={person.avatarHue} size={44} />
        <View style={{ flex: 1, gap: 1 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {person.name}
          </Txt>
          <Txt variant="caption" numberOfLines={1}>
            @{person.handle}
          </Txt>
        </View>
      </View>
      <Txt variant="caption">{t('moderation.suspendedSince', { date: formatDateTime(person.suspendedAt, locale) })}</Txt>
      {person.reason ? <Txt numberOfLines={3}>{REPORT_REASONS.includes(person.reason as ReportReason) ? t(`social.reportReason_${person.reason as ReportReason}`) : person.reason}</Txt> : null}
      <Button label={t('moderation.lift')} icon="undo" variant="ghost" size="sm" loading={busy} onPress={lift} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  suspended: { padding: 16, gap: 8 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

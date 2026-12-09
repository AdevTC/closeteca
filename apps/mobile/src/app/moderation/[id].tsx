import { decisionsFor, MODERATION_NOTE_MAX, type ModerationCase, type ModerationDecision } from '@closeteca/core';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Deadline, useNow } from '@/components/moderation/deadline';
import { Avatar, Card, EmptyState, Field } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { ModalHeader, Section } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { confirmDestructive, haptic, toast } from '@/lib/feedback';
import { formatDateTime } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { decide, useModeration } from '@/lib/moderation';
import { goBack } from '@/lib/nav';
import { useTheme } from '@/lib/theme';

/** One case: what was reported, by whom and why, and the decision. */
export default function ModerationCaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const c = useModeration((s) => s.cases.find((x) => x.reports.some((r) => r.id === id)));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40, gap: 24 }}>
        <ModalHeader mode="back" title={c ? t(`moderation.target_${c.target}`) : t('moderation.title')} />
        {c ? <CaseBody c={c} /> : <EmptyState icon="shield" message={t('moderation.caseGone')} />}
      </ScrollView>
    </View>
  );
}

function CaseBody({ c }: { c: ModerationCase }) {
  const { t, locale } = useI18n();
  const { colors, radii } = useTheme();
  const image = useModeration((s) => (c.garmentImage ? s.images[c.garmentImage] : undefined));
  const now = useNow();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<ModerationDecision | null>(null);
  const person = c.person;

  const run = (d: ModerationDecision) => {
    setBusy(d);
    decide(c, d, note)
      .then(() => {
        haptic.success();
        toast(t(`moderation.done_${d}`));
        goBack('/moderation');
      })
      .catch(() => {
        toast(t('moderation.failed'));
        setBusy(null);
      });
  };

  const onDecision = (d: ModerationDecision) => {
    if (d === 'content_removed') {
      const kind = c.target === 'profile' ? 'comment' : c.target;
      confirmDestructive(t('moderation.confirmRemoveTitle'), t(`moderation.confirmRemove_${kind}`), t('moderation.decision_content_removed'), t('common.cancel'), () => run(d));
    } else if (d === 'user_suspended') {
      confirmDestructive(t('moderation.confirmSuspendTitle', { handle: person?.handle ?? '' }), t('moderation.confirmSuspendBody'), t('moderation.decision_user_suspended'), t('common.cancel'), () => run(d));
    } else {
      run(d);
    }
  };

  return (
    <>
      <Deadline reportedAt={c.reports[0]!.createdAt} now={now} />

      <Section title={t('moderation.reportedContent')}>
        <Card style={{ gap: 10 }}>
          {image ? (
            <View style={[styles.photo, { backgroundColor: colors.garmentStage, borderRadius: radii.field }]}>
              <Image source={{ uri: image }} style={{ width: 160, height: 160 }} contentFit="contain" accessibilityLabel={c.content} />
            </View>
          ) : null}
          <Txt variant="bodyStrong" selectable>
            {c.content || '—'}
          </Txt>
          {c.contentExists ? null : <Txt variant="caption">{t('moderation.contentGone')}</Txt>}
        </Card>
      </Section>

      <Section title={t('moderation.account')}>
        {person ? (
          <View style={{ gap: 8 }}>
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
            {person.suspended ? <Txt variant="label" style={{ color: colors.danger }}>{t('moderation.alreadySuspended')}</Txt> : null}
            {c.previousActions > 0 ? (
              <Txt variant="label" style={{ color: colors.brass }}>
                {t('moderation.previous', { count: c.previousActions })}
              </Txt>
            ) : null}
          </View>
        ) : (
          <Txt color="textMuted">{t('moderation.accountGone')}</Txt>
        )}
      </Section>

      <Section title={t('moderation.reports', { count: c.reports.length })}>
        <View style={{ gap: 4 }}>
          {c.reports.map((r) => (
            <View key={r.id} style={[styles.report, { borderColor: colors.line }]}>
              <Txt variant="bodyStrong">{t(`social.reportReason_${r.reason}`)}</Txt>
              {r.details ? <Txt selectable>{r.details}</Txt> : null}
              <Txt variant="caption">
                {r.reporterHandle ? t('moderation.reportedBy', { handle: r.reporterHandle }) : t('moderation.reportedByGone')}, {formatDateTime(r.createdAt, locale)}
              </Txt>
            </View>
          ))}
        </View>
      </Section>

      <View style={{ gap: 8 }}>
        <Txt variant="label" color="textMuted">
          {t('moderation.note')}
        </Txt>
        <Field
          value={note}
          onChangeText={setNote}
          placeholder={t('moderation.notePlaceholder')}
          multiline
          maxLength={MODERATION_NOTE_MAX}
          accessibilityLabel={t('moderation.note')}
          style={{ minHeight: 72, textAlignVertical: 'top' }}
        />
      </View>

      <View style={{ gap: 10 }}>
        {decisionsFor(c).map((d) => (
          <Button
            key={d}
            label={t(`moderation.decision_${d}`)}
            variant={d === 'user_suspended' ? 'danger' : d === 'content_removed' ? 'primary' : 'ghost'}
            loading={busy === d}
            disabled={busy !== null && busy !== d}
            onPress={() => onDecision(d)}
          />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  photo: { alignSelf: 'flex-start', padding: 8 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  report: { paddingVertical: 10, gap: 3, borderBottomWidth: StyleSheet.hairlineWidth },
});

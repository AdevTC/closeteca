import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Toggle } from '@/components/ui/bits';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ModalHeader } from '@/components/ui/screen';
import { Txt } from '@/components/ui/text';
import { haptic, toast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { goBack } from '@/lib/nav';
import { block, report, REPORT_REASONS, type ReportReason } from '@/lib/social';
import { useTheme } from '@/lib/theme';

/** Report a person, comment or question; optionally block them too. */
export default function ReportSheet() {
  const params = useLocalSearchParams<{ profile?: string; comment?: string; question?: string; garment?: string; name?: string }>();
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = params.name ?? '';

  const send = () => {
    if (!reason) return;
    setBusy(true);
    // What was reported, and who wrote it, so the team sees both.
    const target = { profileId: params.profile, commentId: params.comment, questionId: params.question, garmentId: params.garment };
    report(target, reason)
      .then(() => (alsoBlock && params.profile ? block(params.profile) : undefined))
      .then(() => {
        haptic.success();
        toast(t('social.reportSent'));
        goBack('/social');
      })
      .catch(() => toast(t('social.failed')))
      .finally(() => setBusy(false));
  };

  return (
    <ScrollView style={{ backgroundColor: colors.surface }} contentContainerStyle={{ padding: 20, gap: 14 }}>
      <ModalHeader title={t('social.reportTitle')} />
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {REPORT_REASONS.map((r) => {
          const selected = reason === r;
          return (
            <Pressable
              key={r}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setReason(r)}
              style={[styles.reason, { borderRadius: radii.field, backgroundColor: selected ? colors.accentSoft : colors.surfaceHigh, borderColor: selected ? colors.accent : 'transparent' }]}>
              <Txt variant="bodyStrong" style={{ flex: 1 }}>
                {t(`social.reportReason_${r}`)}
              </Txt>
              {selected ? <Icon name="check" size={18} color={colors.accent} /> : null}
            </Pressable>
          );
        })}
      </View>
      {params.profile && name ? (
        <View style={styles.block}>
          <Txt style={{ flex: 1 }}>{t('social.reportAlsoBlock', { name })}</Txt>
          <Toggle value={alsoBlock} onValueChange={setAlsoBlock} label={t('social.reportAlsoBlock', { name })} />
        </View>
      ) : null}
      <Button label={t('social.reportSend')} icon="flag" size="lg" loading={busy} disabled={!reason} onPress={send} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  reason: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1.5 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

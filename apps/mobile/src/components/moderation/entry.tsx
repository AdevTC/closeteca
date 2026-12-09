import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/bits';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { useIsModerator, useModeration, useModerationLoader, useQueueSummary } from '@/lib/moderation';
import { useTheme } from '@/lib/theme';

/** The way into the panel, on the profile; only moderators see it. */
export function ModerationEntry() {
  const isModerator = useIsModerator();
  useModerationLoader(isModerator);
  if (!isModerator) return null;
  return <Entry />;
}

function Entry() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const ready = useModeration((s) => s.loadedAt > 0);
  const { open, overdue } = useQueueSummary();
  const summary = !ready ? '' : open === 0 ? t('moderation.entryClear') : t('moderation.entryOpen', { count: open });
  return (
    <Card onPress={() => router.push('/moderation')} style={{ gap: 4 }}>
      <View style={styles.row}>
        <Icon name="shield" size={20} color={colors.text} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="bodyStrong">{t('moderation.entry')}</Txt>
          {summary ? (
            <Txt variant="caption">
              {summary}
              {overdue > 0 ? <Txt variant="caption" style={{ color: colors.danger }}>{`. ${t('moderation.entryOverdue', { count: overdue })}`}</Txt> : null}
            </Txt>
          ) : null}
        </View>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

import { durationParts, slaStatus } from '@closeteca/core';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

/** Re-renders every minute so countdowns stay true while the screen is open. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** Time left of the 24 hours (or how late it is): muted, brass in the last hours, red once overdue. */
export function Deadline({ reportedAt, now }: { reportedAt: string; now: Date }) {
  const { t } = useI18n();
  const { colors, radii } = useTheme();
  const sla = slaStatus(reportedAt, now);
  const { hours, minutes } = durationParts(sla.remainingMs);
  const time =
    hours === 0 ? t('moderation.minutesOnly', { minutes }) : minutes === 0 ? t('moderation.hoursOnly', { hours }) : t('moderation.hoursMinutes', { hours, minutes });
  const tone = sla.overdue ? colors.danger : sla.urgent ? colors.brass : colors.textMuted;
  const bg = sla.overdue ? colors.accentSoft : sla.urgent ? colors.brassSoft : colors.surfaceHigh;
  return (
    <View style={[styles.pill, { backgroundColor: bg, borderRadius: radii.small }]}>
      <Icon name="clock" size={13} color={tone} />
      <Txt variant="label" style={{ color: tone }}>
        {sla.overdue ? t('moderation.overdueBy', { time }) : t('moderation.timeLeft', { time })}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
});

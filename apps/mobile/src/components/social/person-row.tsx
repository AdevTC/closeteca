import type { PersonSummary } from '@vaultrobe/core';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/bits';
import { Icon } from '@/components/ui/icon';
import { Txt } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

/** Avatar, name and @handle; opens the profile. Actions go on the right. */
export function PersonRow({ person, right, isPrivate, onPress }: { person: PersonSummary; right?: ReactNode; isPrivate?: boolean; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${person.name}, @${person.handle}`}
        onPress={onPress ?? (() => router.push({ pathname: '/friend/[id]', params: { id: person.id } }))}
        style={({ pressed }) => [styles.who, { opacity: pressed ? 0.7 : 1 }]}>
        <Avatar name={person.name || person.handle} hue={person.avatarHue} size={44} />
        <View style={{ flex: 1 }}>
          <Txt variant="bodyStrong" numberOfLines={1}>
            {person.name || person.handle}
          </Txt>
          <View style={styles.handle}>
            {isPrivate ? <Icon name="lock" size={12} color={colors.textMuted} /> : null}
            <Txt variant="caption" numberOfLines={1}>
              @{person.handle}
            </Txt>
          </View>
        </View>
      </Pressable>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  handle: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});

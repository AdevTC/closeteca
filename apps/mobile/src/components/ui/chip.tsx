import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/lib/feedback';
import type { IconName } from '@/lib/icons';
import { useTheme } from '@/lib/theme';

import { Icon } from './icon';
import { Txt } from './text';

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  swatch?: string;
  icon?: IconName;
  tone?: string;
  style?: StyleProp<ViewStyle>;
}

export function Chip({ label, selected, onPress, swatch, icon, tone, style }: ChipProps) {
  const { colors, radii } = useTheme();
  const bg = selected ? colors.text : colors.surfaceHigh;
  const fg = selected ? colors.bg : tone ?? colors.text;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      disabled={!onPress}
      onPress={() => {
        haptic.tap();
        onPress?.();
      }}
      style={({ pressed }) => [styles.chip, { backgroundColor: bg, borderRadius: radii.chip, opacity: pressed ? 0.8 : 1 }, style]}>
      {swatch ? <View style={[styles.swatch, { backgroundColor: swatch, borderColor: colors.line }]} /> : null}
      {icon ? <Icon name={icon} size={15} color={fg} /> : null}
      <Txt variant="label" style={{ color: fg }}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Horizontally scrolling row of chips that bleeds to the screen edges. */
export function ChipRow({ children, inset = 20 }: { children: React.ReactNode; inset?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: inset }} style={{ marginHorizontal: -inset, flexGrow: 0 }}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36 },
  swatch: { width: 14, height: 14, borderRadius: 7, borderWidth: StyleSheet.hairlineWidth * 2 },
});

import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { IconDef, IconName } from '@/lib/icons';
import { haptic } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';

import { Icon } from './icon';
import { Txt } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'brass' | 'danger';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: IconName | IconDef;
  size?: 'md' | 'lg' | 'sm';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  grow?: boolean;
}

export function Button({ label, onPress, variant = 'primary', icon, size = 'md', loading, disabled, style, grow }: Props) {
  const { colors, radii, fonts } = useTheme();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.accent, fg: colors.accentText },
    secondary: { bg: colors.surfaceHigh, fg: colors.text },
    ghost: { bg: 'transparent', fg: colors.text, border: colors.line },
    brass: { bg: colors.brass, fg: '#1A1408' },
    danger: { bg: 'transparent', fg: colors.danger, border: colors.line },
  };
  const p = palette[variant];
  const height = size === 'lg' ? 56 : size === 'sm' ? 36 : 48;
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      onPress={() => {
        haptic.tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          borderRadius: radii.chip,
          backgroundColor: p.bg,
          borderColor: p.border ?? 'transparent',
          borderWidth: p.border ? StyleSheet.hairlineWidth * 2 : 0,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
          flexGrow: grow ? 1 : 0,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={size === 'sm' ? 16 : 19} color={p.fg} /> : null}
          <Txt variant="label" style={{ color: p.fg, fontFamily: fonts.bodySemibold, fontSize: size === 'lg' ? 17 : size === 'sm' ? 13 : 15 }}>
            {label}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** Round icon-only button for headers and toolbars. */
export function IconButton({ icon, onPress, label, tone = 'surface', badge }: { icon: IconName; onPress: () => void; label: string; tone?: 'surface' | 'clear' | 'accent'; badge?: number }) {
  const { colors } = useTheme();
  const bg = tone === 'surface' ? colors.surfaceHigh : tone === 'accent' ? colors.accent : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: bg, opacity: pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={20} color={tone === 'accent' ? colors.accentText : colors.text} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: colors.accent, borderColor: colors.bg }]}>
          <Txt variant="caption" style={{ color: colors.accentText, fontSize: 10, lineHeight: 12 }}>
            {badge}
          </Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 2, paddingHorizontal: 3 },
});

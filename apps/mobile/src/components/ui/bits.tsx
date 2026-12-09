import type { GarmentStatus } from '@closeteca/core';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/lib/feedback';
import { useI18n } from '@/lib/i18n';
import { STATUS_ICONS, type IconName } from '@/lib/icons';
import { useTheme } from '@/lib/theme';

import { Button } from './button';
import { Icon } from './icon';
import { Txt } from './text';

export function Avatar({ name, hue, size = 40 }: { name: string; hue: number; size?: number }) {
  return (
    <View
      accessibilityLabel={name}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: `hsl(${hue}, 45%, 42%)`, alignItems: 'center', justifyContent: 'center' }}>
      <Txt variant="heading" style={{ color: '#FFF8F0', fontSize: size * 0.46, lineHeight: size * 0.56 }}>
        {name.charAt(0).toUpperCase()}
      </Txt>
    </View>
  );
}

/** Status shown with icon + text + color. Never color alone. */
export function StatusPill({ status, compact }: { status: GarmentStatus; compact?: boolean }) {
  const { status: tones, colors, radii } = useTheme();
  const { t } = useI18n();
  const tone = tones[status];
  return (
    <View style={[styles.pill, { borderRadius: radii.chip, backgroundColor: colors.surfaceHigh }]}>
      <Icon name={STATUS_ICONS[status]} size={compact ? 12 : 14} color={tone} />
      <Txt variant="caption" style={{ color: colors.text, fontSize: compact ? 11 : 12 }}>
        {t(`status.${status}`)}
      </Txt>
    </View>
  );
}

export function EmptyState({ icon, message, action, onAction }: { icon: IconName; message: string; action?: string; onAction?: () => void }) {
  const { colors, radii } = useTheme();
  return (
    <View style={[styles.empty, { backgroundColor: colors.surface, borderRadius: radii.tile }]}>
      <Icon name={icon} size={28} color={colors.textMuted} />
      <Txt variant="body" color="textMuted" align="center">
        {message}
      </Txt>
      {action && onAction ? <Button label={action} onPress={onAction} variant="secondary" size="sm" /> : null}
    </View>
  );
}

export function Field(props: TextInputProps & { icon?: IconName }) {
  const { colors, radii, fonts } = useTheme();
  const { icon, style, ...rest } = props;
  return (
    <View style={[styles.field, { backgroundColor: colors.surfaceHigh, borderRadius: radii.field }]}>
      {icon ? <Icon name={icon} size={18} color={colors.textMuted} /> : null}
      <TextInput
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        style={[{ flex: 1, color: colors.text, fontFamily: fonts.body, fontSize: 16, paddingVertical: 12 }, style]}
        {...rest}
      />
    </View>
  );
}

export function Card({ children, onPress, style, tone = 'surface' }: { children: React.ReactNode; onPress?: () => void; style?: object; tone?: 'surface' | 'brass' | 'accent' }) {
  const { colors, radii } = useTheme();
  const bg = tone === 'brass' ? colors.brassSoft : tone === 'accent' ? colors.accentSoft : colors.surface;
  const content = <View style={[{ backgroundColor: bg, borderRadius: radii.tile, padding: 18, gap: 12 }, style]}>{children}</View>;
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      {content}
    </Pressable>
  );
}

/** Global toast, rendered once in the root layout. */
export function ToastHost() {
  const { message, key, hide } = useToast();
  const { colors, radii } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useI18n();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(hide, 2800);
    return () => clearTimeout(timer);
  }, [message, key, hide]);

  if (!message) return null;
  return (
    <Animated.View
      key={key}
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown}
      accessibilityLiveRegion="polite"
      style={[styles.toast, { bottom: insets.bottom + 110, backgroundColor: colors.text, borderRadius: radii.field }]}>
      <Icon name="check" size={18} color={colors.bg} />
      <Txt variant="label" style={{ color: colors.bg, flex: 1 }}>
        {message}
      </Txt>
      <Txt variant="label" style={{ color: colors.bg, opacity: 0.7 }} onPress={hide}>
        {t('common.close')}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, alignSelf: 'flex-start' },
  empty: { alignItems: 'center', gap: 12, padding: 28 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  toast: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
});

/** Switch in theme colours (the web build otherwise falls back to its own teal). */
export function Toggle({ value, onValueChange, label, disabled }: { value: boolean; onValueChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { colors } = useTheme();
  const webOnly = Platform.OS === 'web' ? ({ activeThumbColor: colors.accentText, activeTrackColor: colors.accent } as object) : {};
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={label}
      thumbColor={Platform.OS === 'android' ? (value ? colors.accentText : colors.textMuted) : undefined}
      trackColor={{ true: colors.accent, false: colors.surfaceHigh }}
      ios_backgroundColor={colors.surfaceHigh}
      {...webOnly}
    />
  );
}

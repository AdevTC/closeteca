import { Pressable, StyleSheet, View } from 'react-native';

import { haptic } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';

import { Txt } from './text';

interface Props<T extends string> {
  value: T;
  options: Array<{ value: T; label: string; count?: number }>;
  onChange: (value: T) => void;
}

export function Segmented<T extends string>({ value, options, onChange }: Props<T>) {
  const { colors, radii } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.track, { backgroundColor: colors.surface, borderRadius: radii.chip, borderColor: colors.line }]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) haptic.tap();
              onChange(o.value);
            }}
            style={[styles.option, { borderRadius: radii.chip, backgroundColor: active ? colors.surfaceHigh : 'transparent' }]}>
            <Txt variant="label" numberOfLines={1} style={{ color: active ? colors.text : colors.textMuted }}>
              {o.label}
              {o.count !== undefined ? <Txt variant="label" style={{ color: active ? colors.accent : colors.textFaint }}>{`  ${o.count}`}</Txt> : null}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, borderWidth: StyleSheet.hairlineWidth * 2 },
  option: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
});

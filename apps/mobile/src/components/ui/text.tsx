import type { Palette } from '@vaultrobe/core';
import { Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme } from '@/lib/theme';

export type TextVariant = 'display' | 'title' | 'heading' | 'subheading' | 'body' | 'bodyStrong' | 'label' | 'caption' | 'number';

interface Props extends TextProps {
  variant?: TextVariant;
  color?: keyof Palette | (string & {});
  align?: TextStyle['textAlign'];
}

/** The only text component. Big Shoulders for display, Instrument Sans for everything else. */
export function Txt({ variant = 'body', color, align, style, ...rest }: Props) {
  const theme = useTheme();
  const { fonts, type } = theme;
  const base: Record<TextVariant, TextStyle> = {
    display: { fontFamily: fonts.display, fontSize: type.display, lineHeight: type.display * 0.98, letterSpacing: -0.5 },
    title: { fontFamily: fonts.display, fontSize: type.xxl, lineHeight: type.xxl * 1.02, letterSpacing: -0.3 },
    heading: { fontFamily: fonts.displayBold, fontSize: type.xl, lineHeight: type.xl * 1.1 },
    subheading: { fontFamily: fonts.bodySemibold, fontSize: type.lg, lineHeight: type.lg * 1.3 },
    body: { fontFamily: fonts.body, fontSize: type.md, lineHeight: type.md * 1.45 },
    bodyStrong: { fontFamily: fonts.bodySemibold, fontSize: type.md, lineHeight: type.md * 1.45 },
    label: { fontFamily: fonts.bodyMedium, fontSize: type.sm, lineHeight: type.sm * 1.4 },
    caption: { fontFamily: fonts.body, fontSize: type.xs, lineHeight: type.xs * 1.45 },
    number: { fontFamily: fonts.display, fontSize: type.xl, lineHeight: type.xl * 1.05, fontVariant: ['tabular-nums'] },
  };
  const resolved = color ? ((theme.colors as unknown as Record<string, string>)[color] ?? color) : variant === 'caption' ? theme.colors.textMuted : theme.colors.text;
  return <Text {...rest} style={[base[variant], { color: resolved, textAlign: align }, style]} />;
}

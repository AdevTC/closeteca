import { SymbolView } from 'expo-symbols';
import type { StyleProp, ViewStyle } from 'react-native';

import { ICONS, type IconDef, type IconName } from '@/lib/icons';
import { useTheme } from '@/lib/theme';

interface Props {
  name: IconName | IconDef;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/** SF Symbols on iOS, Material Symbols on Android and web. */
export function Icon({ name, size = 22, color, style }: Props) {
  const theme = useTheme();
  const def = typeof name === 'string' ? ICONS[name] : name;
  return (
    <SymbolView
      name={{ ios: def.ios, android: def.md as never, web: def.md as never }}
      size={size}
      tintColor={color ?? theme.colors.text}
      style={[{ width: size, height: size }, style]}
    />
  );
}

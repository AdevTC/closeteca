import { fontFamilies, palettes, radii, space, statusColors, typeScale, type Palette, type ThemeName } from '@closeteca/core';
import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { useCloset } from './store';

export interface Theme {
  name: ThemeName;
  colors: Palette;
  status: typeof statusColors;
  radii: typeof radii;
  space: typeof space;
  type: typeof typeScale;
  fonts: typeof fontFamilies;
}

function build(name: ThemeName): Theme {
  return { name, colors: palettes[name], status: statusColors, radii, space, type: typeScale, fonts: fontFamilies };
}

const THEMES: Record<ThemeName, Theme> = { dark: build('dark'), light: build('light') };

const ThemeContext = createContext<Theme>(THEMES.dark);

/** Dark by default; "system" follows the OS. */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const pref = useCloset((s) => s.settings.theme);
  const system = useColorScheme();
  const name: ThemeName = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;

  // In the browser preview, paint the page behind the app too, so overscroll never shows white or black.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.backgroundColor = THEMES[name].colors.bg;
    document.documentElement.style.colorScheme = name;
  }, [name]);

  return <ThemeContext.Provider value={THEMES[name]}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

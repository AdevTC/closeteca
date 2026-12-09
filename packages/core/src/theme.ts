import type { GarmentStatus } from './types';

/**
 * "Selvedge" design tokens. Indigo denim, the red selvedge thread, brass rivets.
 * Shared by the app and the landing page so both feel like the same product.
 */
export type ThemeName = 'dark' | 'light';

export interface Palette {
  bg: string;
  surface: string;
  surfaceHigh: string;
  line: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  brass: string;
  brassSoft: string;
  /** Background behind garment art so white and black garments both read. */
  garmentStage: string;
  success: string;
  danger: string;
  overlay: string;
}

export const palettes: Record<ThemeName, Palette> = {
  dark: {
    bg: '#0E1230',
    surface: '#171C41',
    surfaceHigh: '#222856',
    line: 'rgba(238, 234, 226, 0.10)',
    text: '#EEEAE2',
    textMuted: '#9CA1C8',
    textFaint: '#6A6F99',
    accent: '#E5484D',
    accentText: '#FFF6F2',
    accentSoft: 'rgba(229, 72, 77, 0.16)',
    brass: '#CDAA6B',
    brassSoft: 'rgba(205, 170, 107, 0.16)',
    garmentStage: '#1D2350',
    success: '#5CC79B',
    danger: '#FF6B6B',
    overlay: 'rgba(6, 8, 24, 0.72)',
  },
  light: {
    bg: '#F1F2F8',
    surface: '#FFFFFF',
    surfaceHigh: '#E6E8F3',
    line: 'rgba(20, 25, 56, 0.10)',
    text: '#141938',
    textMuted: '#5A6088',
    textFaint: '#9095B5',
    accent: '#C8323C',
    accentText: '#FFFFFF',
    accentSoft: 'rgba(200, 50, 60, 0.10)',
    brass: '#97763A',
    brassSoft: 'rgba(151, 118, 58, 0.12)',
    garmentStage: '#E3E6F2',
    success: '#1F9D68',
    danger: '#C8323C',
    overlay: 'rgba(20, 25, 56, 0.45)',
  },
};

/** Status colors are paired with an icon and a label everywhere — never color alone. */
export const statusColors: Record<GarmentStatus, string> = {
  available: '#5CC79B',
  worn: '#CDAA6B',
  basket: '#EBA23A',
  washing: '#5AA8EA',
  ironing: '#B98AF0',
  lent: '#F07AA2',
  tailor: '#8FA3B8',
  stored: '#7D84B3',
};

export const radii = { sheet: 28, tile: 20, field: 14, chip: 999, small: 8 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 48 } as const;

/** Type scale from The Elements of Typographic Style: 12 14 16 20 28 40 56. */
export const typeScale = { xs: 12, sm: 14, md: 16, lg: 20, xl: 28, xxl: 40, display: 56 } as const;

export const fontFamilies = {
  display: 'BigShoulders_800ExtraBold',
  displayBold: 'BigShoulders_700Bold',
  body: 'InstrumentSans_400Regular',
  bodyMedium: 'InstrumentSans_500Medium',
  bodySemibold: 'InstrumentSans_600SemiBold',
  bodyBold: 'InstrumentSans_700Bold',
} as const;

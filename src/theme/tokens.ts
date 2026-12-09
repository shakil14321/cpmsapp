/**
 * POMS Mobile design tokens — the single source of truth for colour, type,
 * spacing, radius, elevation and motion.
 *
 * Brand values are digital approximations of the official logo palette. Change
 * them here (and only here) when the brand is finalised; screens and primitives
 * consume semantic roles, never literal hex values.
 *
 * Two layers:
 *  - `Brand` / `Neutral` are the raw palette;
 *  - `LightTheme` / `DarkTheme` map that palette onto semantic roles.
 *
 * `src/constants/theme.ts` remains a compatibility shim for legacy consumers
 * while screens migrate phase by phase.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/* -------------------------------------------------------------------------- */
/* Raw palette                                                                */
/* -------------------------------------------------------------------------- */

export const Brand = {
  navy: '#183447',
  lime: '#D9E923',
  pink: '#F078AC',
} as const;

export const Neutral = {
  canvas: '#F4F7F8',
  surface: '#FFFFFF',
  surfaceAlt: '#E5EAED',
  textPrimary: '#183447',
  textSecondary: '#52616B',
} as const;

/* -------------------------------------------------------------------------- */
/* Colour roles                                                               */
/* -------------------------------------------------------------------------- */

/** Semantic status tones. Brand colours are deliberately not part of this set. */
export type StatusTone =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger';

/** Every tone a badge/chip may use, including workflow and brand accents. */
export type Tone = StatusTone | 'pending' | 'progress' | 'accent' | 'pink';

export interface ToneColors {
  /** Readable foreground on `bg` (tested for contrast). */
  fg: string;
  /** Tinted background (rgba is composited over the surface). */
  bg: string;
  border: string;
}

export interface ThemeColors {
  brand: {
    navy: string;
    lime: string;
    pink: string;
    /** Pink dark enough to be readable as text on the scheme's surfaces. */
    pinkText: string;
  };
  canvas: string;
  surface: string;
  surfaceAlt: string;
  surfaceSelected: string;
  border: string;
  borderStrong: string;
  /** Border for interactive surfaces (inputs); kept at >= 3:1 on the surface. */
  borderInteractive: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  textInverse: string;
  /** Primary control background (deep navy; lifted in dark mode). */
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  /** Lime accent background (active/selected indicators). */
  accent: string;
  onAccent: string;
  /** Solid destructive control background (readable with `onDangerSolid`). */
  dangerSolid: string;
  onDangerSolid: string;
  pink: string;
  pinkText: string;
  scrim: string;
  tone: Record<Tone, ToneColors>;
}

/**
 * Light theme.
 *
 * Text pairs are measured by `src/theme/__tests__/tokens.test.ts`; adjust a
 * value only when the measured ratio stays at or above the assertion.
 */
const lightColors: ThemeColors = {
  brand: {
    navy: Brand.navy,
    lime: Brand.lime,
    pink: Brand.pink,
    pinkText: '#A8326A',
  },
  canvas: Neutral.canvas,
  surface: Neutral.surface,
  surfaceAlt: Neutral.surfaceAlt,
  surfaceSelected: '#EFF5C9',
  border: '#D5E0E5',
  borderStrong: '#B4C5CE',
  borderInteractive: '#7E929C',
  text: Neutral.textPrimary,
  textSecondary: Neutral.textSecondary,
  textTertiary: '#5F717C',
  textInverse: '#FFFFFF',
  primary: Brand.navy,
  primaryPressed: '#0F2635',
  onPrimary: '#FFFFFF',
  accent: Brand.lime,
  onAccent: Brand.navy,
  dangerSolid: '#B42318',
  onDangerSolid: '#FFFFFF',
  pink: Brand.pink,
  pinkText: '#A8326A',
  scrim: 'rgba(9, 20, 28, 0.52)',
  tone: {
    neutral: {
      fg: '#4A5C66',
      bg: 'rgba(82, 97, 107, 0.10)',
      border: 'rgba(82, 97, 107, 0.28)',
    },
    info: {
      fg: '#1B5E7E',
      bg: 'rgba(27, 94, 126, 0.10)',
      border: 'rgba(27, 94, 126, 0.28)',
    },
    success: {
      fg: '#146C43',
      bg: 'rgba(20, 108, 67, 0.10)',
      border: 'rgba(20, 108, 67, 0.28)',
    },
    warning: {
      fg: '#8A5A00',
      bg: 'rgba(180, 83, 9, 0.10)',
      border: 'rgba(180, 83, 9, 0.28)',
    },
    pending: {
      fg: '#8A5A00',
      bg: 'rgba(180, 83, 9, 0.10)',
      border: 'rgba(180, 83, 9, 0.28)',
    },
    danger: {
      fg: '#B42318',
      bg: 'rgba(180, 35, 24, 0.10)',
      border: 'rgba(180, 35, 24, 0.28)',
    },
    progress: {
      fg: '#183447',
      bg: 'rgba(24, 52, 71, 0.08)',
      border: 'rgba(24, 52, 71, 0.24)',
    },
    accent: {
      fg: '#183447',
      bg: 'rgba(217, 233, 35, 0.38)',
      border: 'rgba(163, 177, 14, 0.55)',
    },
    pink: {
      fg: '#A8326A',
      bg: 'rgba(240, 120, 172, 0.14)',
      border: 'rgba(168, 50, 106, 0.30)',
    },
  },
};

/** Dark theme: navy surfaces, lifted primary, lime still the accent. */
const darkColors: ThemeColors = {
  brand: {
    navy: Brand.navy,
    lime: Brand.lime,
    pink: Brand.pink,
    pinkText: '#F7A8CC',
  },
  canvas: '#0C1820',
  surface: '#13232E',
  surfaceAlt: '#1B303C',
  surfaceSelected: '#2C3A22',
  border: '#27404E',
  borderStrong: '#3A5868',
  borderInteractive: '#5F7B8A',
  text: '#F1F6F8',
  textSecondary: '#A9BCC6',
  textTertiary: '#8FA4AF',
  textInverse: '#183447',
  primary: '#2F6A8C',
  primaryPressed: '#3C7FA5',
  onPrimary: '#FFFFFF',
  accent: Brand.lime,
  onAccent: Brand.navy,
  dangerSolid: '#B4433A',
  onDangerSolid: '#FFFFFF',
  pink: Brand.pink,
  pinkText: '#F7A8CC',
  scrim: 'rgba(0, 0, 0, 0.62)',
  tone: {
    neutral: {
      fg: '#C3D3DB',
      bg: 'rgba(195, 211, 219, 0.10)',
      border: 'rgba(195, 211, 219, 0.28)',
    },
    info: {
      fg: '#8FD3EF',
      bg: 'rgba(143, 211, 239, 0.12)',
      border: 'rgba(143, 211, 239, 0.32)',
    },
    success: {
      fg: '#6FE0A8',
      bg: 'rgba(111, 224, 168, 0.12)',
      border: 'rgba(111, 224, 168, 0.32)',
    },
    warning: {
      fg: '#F5C563',
      bg: 'rgba(245, 197, 99, 0.12)',
      border: 'rgba(245, 197, 99, 0.32)',
    },
    pending: {
      fg: '#F5C563',
      bg: 'rgba(245, 197, 99, 0.12)',
      border: 'rgba(245, 197, 99, 0.32)',
    },
    danger: {
      fg: '#FF9B93',
      bg: 'rgba(255, 155, 147, 0.12)',
      border: 'rgba(255, 155, 147, 0.32)',
    },
    progress: {
      fg: '#9FC9E4',
      bg: 'rgba(159, 201, 228, 0.12)',
      border: 'rgba(159, 201, 228, 0.32)',
    },
    accent: {
      fg: '#E9F58A',
      bg: 'rgba(217, 233, 35, 0.14)',
      border: 'rgba(217, 233, 35, 0.40)',
    },
    pink: {
      fg: '#F7A8CC',
      bg: 'rgba(240, 120, 172, 0.16)',
      border: 'rgba(247, 168, 204, 0.34)',
    },
  },
};

/* -------------------------------------------------------------------------- */
/* Typography                                                                 */
/* -------------------------------------------------------------------------- */

export interface TypeToken {
  fontSize: number;
  lineHeight: number;
  fontWeight: TextStyle['fontWeight'];
  letterSpacing?: number;
}

export const Typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: 700 },
  h1: { fontSize: 22, lineHeight: 28, fontWeight: 700 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: 600 },
  body: { fontSize: 15, lineHeight: 22, fontWeight: 400 },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: 600 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: 500 },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 500,
    letterSpacing: 0.4,
  },
  button: { fontSize: 15, lineHeight: 20, fontWeight: 600 },
  mono: { fontSize: 13, lineHeight: 18, fontWeight: 500 },
} as const satisfies Record<string, TypeToken>;

export type TypeRole = keyof typeof Typography;

export const Fonts =
  Platform.select({
    ios: {
      sans: 'system-ui',
      serif: 'ui-serif',
      rounded: 'ui-rounded',
      mono: 'ui-monospace',
    },
    default: {
      sans: 'normal',
      serif: 'serif',
      rounded: 'normal',
      mono: 'monospace',
    },
    web: {
      sans: 'var(--font-display)',
      serif: 'var(--font-serif)',
      rounded: 'var(--font-rounded)',
      mono: 'var(--font-mono)',
    },
  }) ?? { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' };

/* -------------------------------------------------------------------------- */
/* Spacing, radius, elevation, motion                                         */
/* -------------------------------------------------------------------------- */

/** 4-pt rhythm. Index keys are the pixel values used at call sites. */
export const Space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  14: 56,
} as const;

export type SpaceStep = keyof typeof Space;

export const Radius = {
  none: 0,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const Motion = {
  press: 150,
  sheet: 220,
  screen: 250,
} as const;

function shadow(
  color: string,
  opacity: number,
  radius: number,
  offsetY: number,
  elevation: number,
): ViewStyle {
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height: offsetY },
    shadowOpacity: opacity,
    shadowRadius: radius,
    elevation,
  };
}

export const Elevation = {
  light: {
    none: {},
    card: shadow('#0B1B26', 0.06, 2, 1, 1),
    raised: shadow('#0B1B26', 0.08, 8, 2, 3),
    sheet: shadow('#0B1B26', 0.16, 32, 12, 8),
  },
  dark: {
    none: {},
    card: shadow('#000000', 0.35, 3, 1, 1),
    raised: shadow('#000000', 0.45, 10, 3, 3),
    sheet: shadow('#000000', 0.6, 32, 12, 8),
  },
} as const;

/* -------------------------------------------------------------------------- */
/* Theme                                                                      */
/* -------------------------------------------------------------------------- */

export interface AppTheme {
  scheme: 'light' | 'dark';
  colors: ThemeColors;
  typography: typeof Typography;
  space: typeof Space;
  radius: typeof Radius;
  elevation: (typeof Elevation)['light'];
  motion: typeof Motion;

  /* Flat aliases kept so pre-token consumers keep working unchanged. */
  text: string;
  textSecondary: string;
  textTertiary: string;
  background: string;
  backgroundElement: string;
  backgroundSelected: string;
  surface: string;
  canvas: string;
  border: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  danger: string;
  success: string;
  warning: string;
}

function buildTheme(scheme: 'light' | 'dark'): AppTheme {
  const colors = scheme === 'dark' ? darkColors : lightColors;

  return {
    scheme,
    colors,
    typography: Typography,
    space: Space,
    radius: Radius,
    elevation: Elevation[scheme],
    motion: Motion,

    text: colors.text,
    textSecondary: colors.textSecondary,
    textTertiary: colors.textTertiary,
    background: colors.canvas,
    backgroundElement: colors.surfaceAlt,
    backgroundSelected: colors.surfaceSelected,
    surface: colors.surface,
    canvas: colors.canvas,
    border: colors.border,
    primary: colors.primary,
    onPrimary: colors.onPrimary,
    accent: colors.accent,
    onAccent: colors.onAccent,
    danger: colors.tone.danger.fg,
    success: colors.tone.success.fg,
    warning: colors.tone.warning.fg,
  };
}

export const LightTheme = buildTheme('light');
export const DarkTheme = buildTheme('dark');

/**
 * Compatibility shim for the pre-token theme API.
 *
 * New code imports from `@/theme` (tokens, roles, spacing, radius, elevation).
 * This file stays so the screens that still read `Colors`, `Accents`, `Spacing`
 * or `Fonts` keep working while the redesign migrates one screen per phase.
 *
 * Remove individual exports only after `grep` shows no consumers.
 */

import '@/global.css';

import { Platform } from 'react-native';

import {
  DarkTheme,
  Fonts as TokenFonts,
  LightTheme,
  type AppTheme,
} from '@/theme/tokens';

/**
 * Legacy colour map. `light` and `dark` expose the same keys, so
 * `ThemeColor` remains usable for `ThemedText themeColor=…`.
 */
export const Colors = {
  light: {
    text: LightTheme.text,
    textSecondary: LightTheme.textSecondary,
    textTertiary: LightTheme.textTertiary,
    background: LightTheme.background,
    backgroundElement: LightTheme.backgroundElement,
    backgroundSelected: LightTheme.backgroundSelected,
    surface: LightTheme.surface,
    canvas: LightTheme.canvas,
    border: LightTheme.border,
    primary: LightTheme.primary,
    onPrimary: LightTheme.onPrimary,
    accent: LightTheme.accent,
    onAccent: LightTheme.onAccent,
    danger: LightTheme.danger,
    success: LightTheme.success,
    warning: LightTheme.warning,
  },
  dark: {
    text: DarkTheme.text,
    textSecondary: DarkTheme.textSecondary,
    textTertiary: DarkTheme.textTertiary,
    background: DarkTheme.background,
    backgroundElement: DarkTheme.backgroundElement,
    backgroundSelected: DarkTheme.backgroundSelected,
    surface: DarkTheme.surface,
    canvas: DarkTheme.canvas,
    border: DarkTheme.border,
    primary: DarkTheme.primary,
    onPrimary: DarkTheme.onPrimary,
    accent: DarkTheme.accent,
    onAccent: DarkTheme.onAccent,
    danger: DarkTheme.danger,
    success: DarkTheme.success,
    warning: DarkTheme.warning,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export type Theme = AppTheme;

/**
 * Legacy accent names. They now resolve to brand colours instead of the old
 * generic blue SaaS palette; new code should use `theme.colors.tone` or the
 * semantic roles directly.
 *
 * These are scheme-independent by design (the previous API was too), so a
 * screen still using them will not follow dark mode until it migrates.
 */
export type Accent = {
  tint: string;
  color: string;
};

export const Accents = {
  blue: { tint: 'rgba(24, 52, 71, 0.12)', color: '#183447' },
  purple: { tint: 'rgba(168, 50, 106, 0.14)', color: '#A8326A' },
  amber: { tint: 'rgba(180, 83, 9, 0.16)', color: '#8A5A00' },
} as const satisfies Record<string, Accent>;

export const Fonts = TokenFonts;

/** Legacy semantic spacing names retained verbatim. */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

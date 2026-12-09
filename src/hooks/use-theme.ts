/**
 * Resolve the active colour scheme into the semantic theme.
 *
 * Returns the full token set plus the flat legacy aliases (`text`,
 * `backgroundElement`, …) so screens that have not migrated yet keep rendering.
 */

import { DarkTheme, LightTheme, type AppTheme } from '@/theme/tokens';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useTheme(): AppTheme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? DarkTheme : LightTheme;
}

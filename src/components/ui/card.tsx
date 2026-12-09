import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export type CardProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  padding?: CardPadding;
  /** `alt` uses the secondary surface; `outline` removes elevation. */
  variant?: 'surface' | 'alt' | 'outline';
  /** Makes the whole card a single accessible press target. */
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
};

const PADDING: Record<CardPadding, number> = {
  none: 0,
  sm: 12,
  md: 16,
  lg: 24,
};

/**
 * Grouped content surface.
 *
 * One radius, one elevation and one border rule so every card in the app looks
 * the same on Android, iOS and web.
 */
export function Card({
  children,
  style,
  padding = 'md',
  variant = 'surface',
  onPress,
  accessibilityLabel,
  testID,
}: CardProps) {
  const theme = useTheme();

  const surfaceStyle: ViewStyle = {
    backgroundColor:
      variant === 'alt' ? theme.colors.surfaceAlt : theme.colors.surface,
    borderColor: theme.colors.border,
    padding: PADDING[padding],
  };
  const elevationStyle = variant === 'outline' ? theme.elevation.none : theme.elevation.card;

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
          styles.card,
          surfaceStyle,
          elevationStyle,
          pressed && styles.pressed,
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.card, surfaceStyle, elevationStyle, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.9,
  },
});

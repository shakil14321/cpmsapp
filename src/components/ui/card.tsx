import type { ReactNode } from 'react';
import { Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

export type CardProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Rounded surface used to group content on a screen.
 * Keeps the corner radius and the elevation in one place so every card
 * in the app looks the same on both Android and iOS.
 */
export function Card({ children, style }: CardProps) {
  return <ThemedView type="backgroundElement" style={[styles.card, shadow, style]}>{children}</ThemedView>;
}

const shadow = Platform.select<ViewStyle>({
  ios: {
    shadowColor: '#0B1220',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  android: { elevation: 3 },
  default: {},
});

const styles = StyleSheet.create({
  card: {
    borderRadius: Spacing.four,
    padding: Spacing.four,
  },
});

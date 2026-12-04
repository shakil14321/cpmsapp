import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, type StyleProp, type ViewStyle, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import type { Accent } from '@/constants/theme';
import { Spacing } from '@/constants/theme';

export type FeatureCardProps = {
  /** Cross platform symbol, see the `name` prop of `SymbolView`. */
  icon: SymbolViewProps['name'];
  title: string;
  description: string;
  accent: Accent;
  style?: StyleProp<ViewStyle>;
};

/**
 * Compact card that highlights one feature: tinted icon badge, title and description.
 */
export function FeatureCard({ icon, title, description, accent, style }: FeatureCardProps) {
  return (
    <Card style={[styles.card, style]}>
      <View style={[styles.badge, { backgroundColor: accent.tint }]}>
        <SymbolView name={icon} tintColor={accent.color} size={24} />
      </View>
      <ThemedText style={styles.title}>{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {description}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    gap: Spacing.three,
    minHeight: 176,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});

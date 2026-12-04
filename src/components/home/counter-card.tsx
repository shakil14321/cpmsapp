import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import type { Accent } from '@/constants/theme';
import { Spacing } from '@/constants/theme';

export type CounterCardProps = {
  /** Current counter value. */
  count: number;
  accent: Accent;
  /** Label of the action button. */
  buttonLabel?: string;
  onIncrement: () => void;
};

/**
 * Displays a counter together with the button that increments it.
 * The state itself lives in the screen that owns this component.
 */
export function CounterCard({ count, accent, buttonLabel = 'Test Button', onIncrement }: CounterCardProps) {
  const caption =
    count === 0
      ? 'Press the button below to start counting.'
      : `The button has been pressed ${count} ${count === 1 ? 'time' : 'times'}.`;

  return (
    <Card style={styles.card}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.eyebrow}>
        TAP COUNTER
      </ThemedText>

      <View style={[styles.display, { backgroundColor: accent.tint }]}>
        <ThemedText accessibilityLiveRegion="polite" style={[styles.count, { color: accent.color }]}>
          {count}
        </ThemedText>
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {caption}
      </ThemedText>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={buttonLabel}
        accessibilityHint="Increases the counter by one"
        android_ripple={{ color: 'rgba(255, 255, 255, 0.28)' }}
        onPress={onIncrement}
        style={({ pressed }) => [styles.button, { backgroundColor: accent.color }, pressed && styles.buttonPressed]}>
        <SymbolView
          name={{ ios: 'hand.tap.fill', android: 'touch_app', web: 'touch_app' }}
          tintColor="#FFFFFF"
          size={20}
        />
        <ThemedText style={styles.buttonLabel}>{buttonLabel}</ThemedText>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  eyebrow: {
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  display: {
    borderRadius: Spacing.four,
    paddingVertical: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    fontSize: 56,
    lineHeight: 64,
    fontWeight: '700',
    letterSpacing: -1,
  },
  button: {
    minHeight: 54,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: 16,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonLabel: {
    color: '#FFFFFF',
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '700',
  },
});

import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { Tone } from '@/theme/tokens';

export type ProgressBarProps = {
  /** Current value; clamped to 0…max. */
  value: number;
  max?: number;
  label?: string;
  tone?: Extract<Tone, 'progress' | 'success' | 'danger' | 'accent'>;
  showValue?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Horizontal progress indicator (brand navy by default, lime available). */
export function ProgressBar({
  value,
  max = 100,
  label,
  tone = 'progress',
  showValue = false,
  style,
  testID,
}: ProgressBarProps) {
  const theme = useTheme();
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(safeMax, Math.max(0, value));
  const percent = Math.round((clamped / safeMax) * 100);
  const fillColor =
    tone === 'accent' ? theme.colors.accent : theme.colors.tone[tone].fg;

  return (
    <View style={[styles.container, style]}>
      {label || showValue ? (
        <View style={styles.header}>
          {label ? (
            <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
              {label}
            </Text>
          ) : null}
          {showValue ? (
            <Text style={[styles.label, { color: theme.colors.text }]}>{percent}%</Text>
          ) : null}
        </View>
      ) : null}
      <View
        testID={testID}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label ?? 'Progress'}
        accessibilityValue={{ min: 0, max: safeMax, now: clamped }}
        style={[styles.track, { backgroundColor: theme.colors.surfaceAlt }]}
      >
        <View
          style={[
            styles.fill,
            { width: `${percent}%`, backgroundColor: fillColor },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 500,
  },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});

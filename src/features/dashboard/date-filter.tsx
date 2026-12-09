import { Pressable, View, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type DateRange = 'today' | '7d' | '15d' | '30d';

export const DATE_RANGES: { value: DateRange; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 Days' },
  { value: '15d', label: 'Last 15 Days' },
  { value: '30d', label: 'Last 30 Days' },
];

export interface DateFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

export function DateFilter({ value, onChange }: DateFilterProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {DATE_RANGES.map((range) => {
        const selected = range.value === value;
        return (
          <Pressable
            key={range.value}
            onPress={() => onChange(range.value)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[
              styles.chip,
              selected && {
                backgroundColor: colors.accent,
              },
              !selected && {
                backgroundColor: colors.surfaceAlt,
              },
            ]}
          >
            <ThemedText
              type="small"
              style={[
                styles.label,
                selected && { color: colors.onAccent, fontWeight: '700' },
                !selected && { color: colors.text },
              ]}
            >
              {range.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: 999,
    minHeight: 32,
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});

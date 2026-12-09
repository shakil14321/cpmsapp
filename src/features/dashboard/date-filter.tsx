import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { OptionSheet } from '@/components/ui/option-sheet';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { rangeLabel } from './date-range';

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
  /** A new window is in flight; the current figures are still on screen. */
  isUpdating?: boolean;
}

/**
 * Date-window selector: one pill showing the active range that opens the shared
 * bottom sheet with every option and the exact dates each one resolves to.
 *
 * Changing the range refetches the dashboard and production reports for orders
 * created inside that window.
 */
export function DateFilter({ value, onChange, isUpdating = false }: DateFilterProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const selected = DATE_RANGES.find((range) => range.value === value) ?? DATE_RANGES[0];
  const today = new Date();

  return (
    <View style={styles.container}>
      <Pressable
        testID="date-filter-trigger"
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Date range: ${selected.label}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: theme.colors.accent },
          pressed && styles.pressed,
        ]}
      >
        <ThemedText type="smallBold" style={{ color: theme.colors.onAccent }}>
          {selected.label}
        </ThemedText>
        <ThemedText
          style={[styles.chevron, { color: theme.colors.onAccent }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          ▾
        </ThemedText>
      </Pressable>

      {isUpdating ? (
        <ThemedText type="small" themeColor="textSecondary">
          Updating…
        </ThemedText>
      ) : null}

      <OptionSheet
        visible={open}
        title="Date range"
        description="Figures count orders created in the selected window."
        options={DATE_RANGES.map((range) => ({
          value: range.value,
          label: range.label,
          description: rangeLabel(range.value, today),
        }))}
        onSelect={(next) => {
          onChange(next as DateRange);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    minHeight: 40,
  },
  chevron: {
    fontSize: 12,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.8,
  },
});

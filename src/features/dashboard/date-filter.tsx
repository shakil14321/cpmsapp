import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { OptionSheet } from '@/components/ui/option-sheet';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type DateRange = 'today' | '7d' | '15d' | '30d';

export const DATE_RANGES: { value: DateRange; label: string; labelKey: string }[] = [
  { value: 'today', label: 'Today', labelKey: 'dashboard:ranges.today' },
  { value: '7d', label: 'Last 7 Days', labelKey: 'dashboard:ranges.7d' },
  { value: '15d', label: 'Last 15 Days', labelKey: 'dashboard:ranges.15d' },
  { value: '30d', label: 'Last 30 Days', labelKey: 'dashboard:ranges.30d' },
];

export interface DateFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  /** A new window is in flight; the current figures are still on screen. */
  isUpdating?: boolean;
}

/**
 * Date-window selector: one pill showing the active range that opens the shared
 * bottom sheet with every option.
 *
 * Changing the range refetches the dashboard and production reports for orders
 * created inside that window.
 */
export function DateFilter({ value, onChange, isUpdating = false }: DateFilterProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const selected = DATE_RANGES.find((range) => range.value === value) ?? DATE_RANGES[0];
  const selectedLabel = t(selected.labelKey);

  return (
    <View style={styles.container}>
      <Pressable
        testID="date-filter-trigger"
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('dashboard:dateRangeLabel', { label: selectedLabel })}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: theme.colors.accent },
          pressed && styles.pressed,
        ]}
      >
        <ThemedText type="smallBold" style={{ color: theme.colors.onAccent }}>
          {selectedLabel}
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
          {t('common:actions.updating')}
        </ThemedText>
      ) : null}

      <OptionSheet
        visible={open}
        title={t('dashboard:dateRange')}
        options={DATE_RANGES.map((range) => ({
          value: range.value,
          label: t(range.labelKey),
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

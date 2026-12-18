import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { OptionSheet } from '@/components/ui/option-sheet';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { EmployeePerformanceRow } from '@/features/reports/types';

/**
 * The slice of the employee report query this section renders. Structurally
 * compatible with `useEmployeePerformanceReport`, so tests can pass plain data.
 */
export interface EmployeeReportQuery {
  data?: EmployeePerformanceRow[];
  isPending: boolean;
  isError: boolean;
}

/** Rows arrive sorted by name: keep the current pick, else show the first. */
export function pickEmployee(
  rows: EmployeePerformanceRow[],
  employeeId: string | null,
): EmployeePerformanceRow | null {
  return rows.find((row) => row.employee.id === employeeId) ?? rows[0] ?? null;
}

function initialsOf(fullName: string): string {
  return fullName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/* -------------------------------------------------------------------------- */
/* Employee selector                                                          */
/* -------------------------------------------------------------------------- */

export interface EmployeeFilterBarProps {
  rows: EmployeePerformanceRow[];
  selectedId: string | null;
  onSelect: (employeeId: string) => void;
  /** A new date window is in flight; the current card is still on screen. */
  isUpdating?: boolean;
}

/**
 * Employee picker for the dashboard: the pill shows the active employee and
 * opens the shared bottom sheet listing everyone in the viewer's scope by full
 * name. It scrolls with the rest of the dashboard.
 */
export function EmployeeFilterBar({
  rows,
  selectedId,
  onSelect,
  isUpdating = false,
}: EmployeeFilterBarProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  const selected = pickEmployee(rows, selectedId);
  const label = selected?.employee.full_name ?? t('dashboard:employee.noEmployees');
  const disabled = rows.length === 0;

  return (
    <View style={styles.bar} testID="employee-filter-bar">
      <View style={styles.barRow}>
        <ThemedText type="smallBold" numberOfLines={1} style={styles.barTitle}>
          {t('dashboard:employee.sectionTitle')}
        </ThemedText>
        {isUpdating ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('common:actions.updating')}
          </ThemedText>
        ) : null}
      </View>

      <Pressable
        testID="employee-filter-trigger"
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('dashboard:employee.pickerLabel', { name: label })}
        accessibilityState={{ expanded: open, disabled }}
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: theme.colors.accent },
          disabled && styles.triggerDisabled,
          pressed && !disabled && styles.pressed,
        ]}
      >
        <ThemedText
          type="smallBold"
          numberOfLines={1}
          style={[styles.triggerLabel, { color: theme.colors.onAccent }]}
        >
          {label}
        </ThemedText>
        <ThemedText
          style={[styles.chevron, { color: theme.colors.onAccent }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          ▾
        </ThemedText>
      </Pressable>

      <OptionSheet
        visible={open}
        title={t('dashboard:employee.pickerTitle')}
        searchable
        emptyLabel={t('dashboard:employee.emptyOptions')}
        options={rows.map((row) => ({
          value: row.employee.id,
          label: row.employee.full_name,
        }))}
        onSelect={(employeeId) => {
          onSelect(employeeId);
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Single employee card                                                       */
/* -------------------------------------------------------------------------- */

export interface EmployeePerformanceCardProps {
  row: EmployeePerformanceRow;
  onPress?: () => void;
}

/**
 * One employee's load for the selected date window. The three figures come
 * straight from the report; nothing is derived on the client beyond the ring
 * labels, so a zero always means "no orders in this range".
 */
export function EmployeePerformanceCard({
  row,
  onPress,
}: EmployeePerformanceCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { employee } = row;

  const stats = [
    {
      key: 'assigned',
      label: t('dashboard:employee.assigned'),
      value: row.assigned_orders,
      tone: theme.colors.tone.progress,
    },
    {
      key: 'completed',
      label: t('dashboard:employee.completed'),
      value: row.completed_orders,
      tone: theme.colors.tone.success,
    },
    {
      key: 'pending',
      label: t('dashboard:employee.pending'),
      value: row.pending_orders,
      tone: theme.colors.tone.pending,
    },
  ];

  return (
    <Card
      style={styles.card}
      onPress={onPress}
      testID="employee-performance-card"
      accessibilityLabel={`${employee.full_name}`}
    >
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: theme.colors.surfaceAlt }]}>
          <ThemedText type="smallBold">{initialsOf(employee.full_name)}</ThemedText>
        </View>
        <View style={styles.nameBlock}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {employee.full_name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {employee.employee_code}
          </ThemedText>
        </View>
        {onPress ? (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            ›
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.statsRow}>
        {stats.map((stat) => (
          <View
            key={stat.key}
            testID={`employee-stat-${stat.key}`}
            style={[
              styles.stat,
              { backgroundColor: stat.tone.bg, borderColor: stat.tone.border },
            ]}
          >
            <ThemedText style={[styles.statValue, { color: stat.tone.fg }]}>
              {stat.value}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {stat.label}
            </ThemedText>
          </View>
        ))}
      </View>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Loading / error / empty wrapper                                            */
/* -------------------------------------------------------------------------- */

export interface EmployeePerformanceBodyProps {
  report: EmployeeReportQuery;
  employeeId: string | null;
  onPressEmployee?: (employeeId: string) => void;
}

export function EmployeePerformanceBody({
  report,
  employeeId,
  onPressEmployee,
}: EmployeePerformanceBodyProps) {
  const { t } = useTranslation();
  if (report.isPending) {
    return (
      <View style={styles.state} testID="employee-performance-loading">
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:employee.loading')}
        </ThemedText>
      </View>
    );
  }

  if (report.isError) {
    return (
      <View style={styles.state} testID="employee-performance-error">
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:employee.error')}
        </ThemedText>
      </View>
    );
  }

  const selected = pickEmployee(report.data ?? [], employeeId);

  if (!selected) {
    return (
      <View style={styles.state} testID="employee-performance-empty">
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:employee.empty')}
        </ThemedText>
      </View>
    );
  }

  return (
    <EmployeePerformanceCard
      row={selected}
      onPress={
        onPressEmployee
          ? () => onPressEmployee(selected.employee.id)
          : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: Spacing.two,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  barTitle: {
    flexShrink: 1,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
    minHeight: 40,
    maxWidth: '100%',
  },
  triggerLabel: {
    flexShrink: 1,
  },
  triggerDisabled: {
    opacity: 0.5,
  },
  chevron: {
    fontSize: 12,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.8,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameBlock: {
    flex: 1,
    gap: 2,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
  },
  statValue: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  state: {
    padding: Spacing.three,
    alignItems: 'center',
  },
});

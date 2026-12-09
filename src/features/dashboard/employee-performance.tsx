import { Pressable, View, StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useEmployeePerformanceReport } from '@/features/reports/hooks';
import type { EmployeePerformanceRow } from '@/features/reports/types';

export interface EmployeePerformanceProps {
  canView: boolean;
  onPressEmployee?: (employeeId: string) => void;
}

function EmployeeCard({
  row,
  onPress,
}: {
  row: EmployeePerformanceRow;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const { employee } = row;

  const initials = employee.full_name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.cardWrap,
        pressed && onPress && { opacity: 0.85 },
      ]}
    >
      <Card style={styles.card}>
        <View style={styles.header}>
          <View
            style={[styles.avatar, { backgroundColor: colors.surfaceAlt }]}
          >
            <ThemedText type="smallBold" style={{ color: colors.text }}>
              {initials}
            </ThemedText>
          </View>
          <View style={styles.nameBlock}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {employee.full_name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {employee.employee_code}
            </ThemedText>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <ThemedText type="small" themeColor="textSecondary">
              Cutting assigned
            </ThemedText>
            <ThemedText type="smallBold">{row.cutting_assigned}</ThemedText>
          </View>
          <View style={styles.stat}>
            <ThemedText type="small" themeColor="textSecondary">
              Operator assigned
            </ThemedText>
            <ThemedText type="smallBold">{row.operator_assigned}</ThemedText>
          </View>
          <View style={styles.stat}>
            <ThemedText type="small" themeColor="textSecondary">
              Completion credits
            </ThemedText>
            <ThemedText type="smallBold">{row.completion_credits}</ThemedText>
          </View>
        </View>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: 'rgba(217, 119, 6, 0.12)' }]}>
            <ThemedText type="small" style={{ color: '#92400E' }}>
              Pending
            </ThemedText>
          </View>
          <View style={[styles.badge, { backgroundColor: 'rgba(22, 163, 74, 0.12)' }]}>
            <ThemedText type="small" style={{ color: '#166534' }}>
              Completed
            </ThemedText>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export function EmployeePerformance({
  canView,
  onPressEmployee,
}: EmployeePerformanceProps) {
  const report = useEmployeePerformanceReport({ limit: 500 });

  if (!canView) return null;

  if (report.isPending) {
    return (
      <View style={styles.loading}>
        <ThemedText type="small" themeColor="textSecondary">
          Loading employee performance…
        </ThemedText>
      </View>
    );
  }

  if (report.isError) {
    return (
      <View style={styles.alert}>
        <ThemedText type="small" style={styles.alertText}>
          Employee performance is unavailable right now.
        </ThemedText>
      </View>
    );
  }

  const rows = report.data ?? [];

  if (rows.length === 0) {
    return (
      <View style={styles.empty}>
        <ThemedText type="small" themeColor="textSecondary">
          No employee performance data available for your scope.
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row.employee.id} style={styles.gridItem}>
          <EmployeeCard
            row={row}
            onPress={
              onPressEmployee
                ? () => onPressEmployee(row.employee.id)
                : undefined
            }
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    padding: Spacing.three,
    alignItems: 'center',
  },
  alert: {
    backgroundColor: 'rgba(217, 119, 6, 0.12)',
    borderColor: '#D97706',
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  alertText: {
    color: '#92400E',
  },
  empty: {
    padding: Spacing.three,
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  gridItem: {
    width: '100%',
  },
  cardWrap: {
    flex: 1,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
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
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.one,
  },
});

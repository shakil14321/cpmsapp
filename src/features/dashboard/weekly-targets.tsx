import { View, StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTargetsReport } from '@/features/reports/hooks';
import type { ReportDateWindow } from '@/features/reports/types';
import { formatNumber } from '@/lib/utils/format';

export interface WeeklyTargetsProps {
  /** Restrict the list to one employee; omit to show every target in scope. */
  employeeId?: string | null;
  /** Inclusive window from the dashboard date filter. */
  window?: ReportDateWindow;
}

/**
 * Target achievement for the dashboard filters.
 *
 * The employee pick narrows the list to that person's targets, and the date
 * window keeps the targets whose period overlaps it. The bar always shows
 * whole-period progress (the server's own `achievement_percent`); when a window
 * is active the row also reports how many credits were earned inside it, so the
 * date filter is visible without redefining what the target means.
 */
export function WeeklyTargets({ employeeId, window }: WeeklyTargetsProps) {
  const theme = useTheme();
  const report = useTargetsReport({
    limit: 50,
    employee_id: employeeId ?? undefined,
    ...window,
  });
  const windowed = Boolean(window?.start_date || window?.end_date);

  if (report.isPending) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Loading targets…
        </ThemedText>
      </Card>
    );
  }

  if (report.isError || !report.data || report.data.length === 0) {
    return (
      <Card style={styles.card}>
        <ThemedText type="smallBold">Targets</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {employeeId
            ? 'No targets for this employee in the selected range.'
            : windowed
              ? 'No targets configured for the selected range.'
              : 'No targets configured yet.'}
        </ThemedText>
      </Card>
    );
  }

  const rows = report.data;

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Targets</ThemedText>
      {rows.map((row) => {
        // Server-computed and already capped at 100; never derived here.
        const pct = Math.round(row.achievement_percent);
        return (
          <View key={row.target_id} style={styles.row}>
            <View style={styles.info}>
              <ThemedText type="small" numberOfLines={1}>
                {row.employee.full_name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {row.department} · {row.period_type} · {row.start_date} – {row.end_date}
              </ThemedText>
            </View>
            <View style={styles.progress}>
              <View
                style={[
                  styles.barTrack,
                  { backgroundColor: theme.colors.tone.progress.bg },
                ]}
              >
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.min(100, pct)}%`,
                      backgroundColor: theme.colors.tone.progress.fg,
                    },
                  ]}
                />
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {formatNumber(row.achieved)} / {formatNumber(row.target_count)} ({pct}%)
                {windowed
                  ? ` · ${formatNumber(row.achieved_in_window)} in this range`
                  : ''}
              </ThemedText>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    gap: Spacing.one,
    paddingVertical: Spacing.one,
  },
  info: {
    gap: 2,
  },
  progress: {
    gap: Spacing.half,
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
});

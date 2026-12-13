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
  /** Name of the active preset (e.g. `Last 7 Days`) for the range row. */
  rangeName?: string;
}

/**
 * Target achievement for the dashboard filters.
 *
 * The employee pick narrows the list to that person's targets, and the date
 * window keeps the targets whose period overlaps it. The bar measures what was
 * earned **inside the selected window** against the configured target, so
 * changing the top filter changes the figures; the whole-period progress the
 * server computes stays underneath as context. Neither number is derived from
 * anything but real credits and the target itself.
 */
export function WeeklyTargets({ employeeId, window, rangeName }: WeeklyTargetsProps) {
  const theme = useTheme();
  const report = useTargetsReport({
    limit: 50,
    employee_id: employeeId ?? undefined,
    ...window,
  });
  const windowed = Boolean(window?.start_date || window?.end_date);
  const rangeLabel = rangeName ?? 'this range';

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

  // Group targets by period type: Daily / Weekly / Monthly
  const dailyRows: typeof rows = [];
  const weeklyRows: typeof rows = [];
  const monthlyRows: typeof rows = [];

  for (const row of rows) {
    switch (row.period_type) {
      case 'DAILY':
        dailyRows.push(row);
        break;
      case 'WEEKLY':
        weeklyRows.push(row);
        break;
      case 'MONTHLY':
        monthlyRows.push(row);
        break;
      default:
        break;
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold">Targets</ThemedText>
        {windowed ? (
          <ThemedText type="small" themeColor="textSecondary">
            {rangeName ?? 'Selected range'}
          </ThemedText>
        ) : null}
      </View>

            {dailyRows.length > 0 ? (
        <View style={styles.dailyCard}>
          <ThemedText type="smallBold" style={{ fontSize: 14, marginBottom: Spacing.half }}>
            Daily targets
          </ThemedText>
          {dailyRows.map((row) => {
            const rangePercent = row.target_count
              ? Math.min(100, Math.round((row.achieved_in_window / row.target_count) * 100))
              : 0;
            const periodPercent = Math.round(row.achievement_percent);
            const barPercent = windowed ? rangePercent : periodPercent;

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
                          width: `${Math.min(100, barPercent)}%`,
                          backgroundColor: theme.colors.tone.progress.fg,
                        },
                      ]}
                    />
                  </View>
                  {windowed ? (
                    <>
                      <ThemedText type="smallBold">
                        {formatNumber(row.achieved_in_window)} /{' '}
                        {formatNumber(row.target_count)} in {rangeLabel} (
                        {rangePercent}%)
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        Whole period: {formatNumber(row.achieved)} /{' '}
                        {formatNumber(row.target_count)} ({periodPercent}%)
                      </ThemedText>
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatNumber(row.achieved)} / {formatNumber(row.target_count)} (
                        {periodPercent}%)
                    </ThemedText>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

            {weeklyRows.length > 0 ? (
        <View style={styles.weeklyCard}>
          <ThemedText type="smallBold" style={{ fontSize: 14, marginBottom: Spacing.half }}>
            Weekly targets
          </ThemedText>
          {weeklyRows.map((row) => {
            const rangePercent = row.target_count
              ? Math.min(100, Math.round((row.achieved_in_window / row.target_count) * 100))
              : 0;
            const periodPercent = Math.round(row.achievement_percent);
            const barPercent = windowed ? rangePercent : periodPercent;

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
                          width: `${Math.min(100, barPercent)}%`,
                          backgroundColor: theme.colors.tone.progress.fg,
                        },
                      ]}
                    />
                  </View>
                  {windowed ? (
                    <>
                      <ThemedText type="smallBold">
                        {formatNumber(row.achieved_in_window)} /{' '}
                        {formatNumber(row.target_count)} in {rangeLabel} (
                        {rangePercent}%)
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        Whole period: {formatNumber(row.achieved)} /{' '}
                        {formatNumber(row.target_count)} ({periodPercent}%)
                      </ThemedText>
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatNumber(row.achieved)} / {formatNumber(row.target_count)} (
                        {periodPercent}%)
                    </ThemedText>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

            {monthlyRows.length > 0 ? (
        <View style={styles.monthlyCard}>
          <ThemedText type="smallBold" style={{ fontSize: 14, marginBottom: Spacing.half }}>
            Monthly targets
          </ThemedText>
          {monthlyRows.map((row) => {
            const rangePercent = row.target_count
              ? Math.min(100, Math.round((row.achieved_in_window / row.target_count) * 100))
              : 0;
            const periodPercent = Math.round(row.achievement_percent);
            const barPercent = windowed ? rangePercent : periodPercent;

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
                          width: `${Math.min(100, barPercent)}%`,
                          backgroundColor: theme.colors.tone.progress.fg,
                        },
                      ]}
                    />
                  </View>
                  {windowed ? (
                    <>
                      <ThemedText type="smallBold">
                        {formatNumber(row.achieved_in_window)} /{' '}
                        {formatNumber(row.target_count)} in {rangeLabel} (
                        {rangePercent}%)
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        Whole period: {formatNumber(row.achieved)} /{' '}
                        {formatNumber(row.target_count)} ({periodPercent}%)
                      </ThemedText>
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {formatNumber(row.achieved)} / {formatNumber(row.target_count)} (
                        {periodPercent}%)
                    </ThemedText>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  dailyCard: {
    marginBottom: Spacing.two,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D9E923',
  },
  weeklyCard: {
    marginBottom: Spacing.two,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D9E923',
  },
  monthlyCard: {
    marginBottom: Spacing.two,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#D9E923',
  },
});

import { View, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTargetsReport } from '@/features/reports/hooks';
import type { ReportDateWindow } from '@/features/reports/types';
import { enumLabel } from '@/i18n/labels';
import { formatDate, formatNumber } from '@/lib/utils/format';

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
  const { t } = useTranslation();
  const theme = useTheme();
  const report = useTargetsReport({
    limit: 50,
    employee_id: employeeId ?? undefined,
    ...window,
  });
  const windowed = Boolean(window?.start_date || window?.end_date);
  const rangeLabel = rangeName ?? t('dashboard:weeklyTargets.thisRange');

  if (report.isPending) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:weeklyTargets.loading')}
        </ThemedText>
      </Card>
    );
  }

  if (report.isError || !report.data || report.data.length === 0) {
    return null;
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

  // Only render if at least one period has targets
  const hasContent = dailyRows.length > 0 || weeklyRows.length > 0 || monthlyRows.length > 0;
  if (!hasContent) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{t('dashboard:weeklyTargets.title')}</ThemedText>
        {windowed ? (
          <ThemedText type="small" themeColor="textSecondary">
            {rangeName ?? t('dashboard:weeklyTargets.selectedRange')}
          </ThemedText>
        ) : null}
      </View>

            {dailyRows.length > 0 ? (
        <View style={styles.dailyCard}>
          <ThemedText type="smallBold" style={{ fontSize: 14, marginBottom: Spacing.half }}>
            {t('dashboard:weeklyTargets.daily')}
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
                    {enumLabel('department', row.department)} · {enumLabel('period', row.period_type)} · {formatDate(row.start_date)} – {formatDate(row.end_date)}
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
                        {t('dashboard:weeklyTargets.inRange', {
                          achieved: formatNumber(row.achieved_in_window),
                          target: formatNumber(row.target_count),
                          range: rangeLabel,
                          percent: formatNumber(rangePercent),
                        })}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('dashboard:weeklyTargets.wholePeriod', {
                          achieved: formatNumber(row.achieved),
                          target: formatNumber(row.target_count),
                          percent: formatNumber(periodPercent),
                        })}
                      </ThemedText>
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('dashboard:weeklyTargets.periodProgress', {
                        achieved: formatNumber(row.achieved),
                        target: formatNumber(row.target_count),
                        percent: formatNumber(periodPercent),
                      })}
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
            {t('dashboard:weeklyTargets.weekly')}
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
                    {enumLabel('department', row.department)} · {enumLabel('period', row.period_type)} · {formatDate(row.start_date)} – {formatDate(row.end_date)}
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
                        {t('dashboard:weeklyTargets.inRange', {
                          achieved: formatNumber(row.achieved_in_window),
                          target: formatNumber(row.target_count),
                          range: rangeLabel,
                          percent: formatNumber(rangePercent),
                        })}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('dashboard:weeklyTargets.wholePeriod', {
                          achieved: formatNumber(row.achieved),
                          target: formatNumber(row.target_count),
                          percent: formatNumber(periodPercent),
                        })}
                      </ThemedText>
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('dashboard:weeklyTargets.periodProgress', {
                        achieved: formatNumber(row.achieved),
                        target: formatNumber(row.target_count),
                        percent: formatNumber(periodPercent),
                      })}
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
            {t('dashboard:weeklyTargets.monthly')}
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
                    {enumLabel('department', row.department)} · {enumLabel('period', row.period_type)} · {formatDate(row.start_date)} – {formatDate(row.end_date)}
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
                        {t('dashboard:weeklyTargets.inRange', {
                          achieved: formatNumber(row.achieved_in_window),
                          target: formatNumber(row.target_count),
                          range: rangeLabel,
                          percent: formatNumber(rangePercent),
                        })}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('dashboard:weeklyTargets.wholePeriod', {
                          achieved: formatNumber(row.achieved),
                          target: formatNumber(row.target_count),
                          percent: formatNumber(periodPercent),
                        })}
                      </ThemedText>
                    </>
                  ) : (
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('dashboard:weeklyTargets.periodProgress', {
                        achieved: formatNumber(row.achieved),
                        target: formatNumber(row.target_count),
                        percent: formatNumber(periodPercent),
                      })}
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

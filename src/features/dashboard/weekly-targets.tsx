import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useTargetsReport } from '@/features/reports/hooks';
import type {
  ReportDateWindow,
  TargetAchievementRow,
} from '@/features/reports/types';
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

const PERIOD_ORDER = ['DAILY', 'WEEKLY', 'MONTHLY'] as const;

function rangeText(start: string, end: string): string {
  const startLabel = formatDate(start);
  const endLabel = formatDate(end);
  return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
}

function TargetRow({
  row,
  windowed,
  rangeLabel,
}: {
  row: TargetAchievementRow;
  windowed: boolean;
  rangeLabel: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const rangePercent = row.target_count
    ? Math.min(100, Math.round((row.achieved_in_window / row.target_count) * 100))
    : 0;
  const periodPercent = Math.round(row.achievement_percent);
  const percent = windowed ? rangePercent : periodPercent;
  const achieved = windowed ? row.achieved_in_window : row.achieved;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('targets:openTargetA11y', {
        name: row.employee.full_name,
      })}
      onPress={() => router.push(`/targets/${row.target_id}` as Href)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowHeader}>
        <View style={styles.rowInfo}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {row.employee.full_name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {enumLabel('department', row.department)} ·{' '}
            {rangeText(row.start_date, row.end_date)}
          </ThemedText>
        </View>
        <ThemedText type="smallBold">
          {t('dashboard:weeklyTargets.percent', {
            percent: formatNumber(percent),
          })}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          ›
        </ThemedText>
      </View>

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
              width: `${Math.min(100, percent)}%`,
              backgroundColor: theme.colors.tone.progress.fg,
            },
          ]}
        />
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {windowed
          ? t('dashboard:weeklyTargets.inRangeTotal', {
              achieved: formatNumber(achieved),
              target: formatNumber(row.target_count),
              range: rangeLabel,
              rangePercent: formatNumber(rangePercent),
              wholeAchieved: formatNumber(row.achieved),
              wholePercent: formatNumber(periodPercent),
            })
          : t('dashboard:weeklyTargets.periodProgress', {
              achieved: formatNumber(achieved),
              target: formatNumber(row.target_count),
              percent: formatNumber(periodPercent),
            })}
      </ThemedText>
    </Pressable>
  );
}

/**
 * Target achievement for the dashboard filters.
 *
 * Each row opens the target detail. The bar measures what was earned inside
 * the selected window against the configured target, and the figures line
 * also shows whole-period progress as context.
 */
export function WeeklyTargets({
  employeeId,
  window,
  rangeName,
}: WeeklyTargetsProps) {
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

  if (report.isError) {
    return null;
  }

  const rows = report.data ?? [];

  if (rows.length === 0) {
    if (!employeeId) return null;
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:weeklyTargets.empty')}
        </ThemedText>
      </Card>
    );
  }

  const groups = PERIOD_ORDER.map((period) => ({
    period,
    rows: rows.filter((row) => row.period_type === period),
  })).filter((group) => group.rows.length > 0);

  if (groups.length === 0) {
    return null;
  }

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold">
          {t('dashboard:weeklyTargets.title')}
        </ThemedText>
        {windowed ? (
          <ThemedText type="small" themeColor="textSecondary">
            {rangeLabel}
          </ThemedText>
        ) : null}
      </View>

      {groups.map((group, groupIndex) => (
        <View
          key={group.period}
          style={[
            styles.group,
            groupIndex > 0 && {
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: theme.colors.primary,
              paddingTop: Spacing.two,
            },
          ]}
        >
          <ThemedText type="small" themeColor="textSecondary" style={styles.groupLabel}>
            {enumLabel('period', group.period)}
          </ThemedText>
          {group.rows.map((row, index) => (
            <View key={row.target_id}>
              {index > 0 ? (
                <View
                  style={[styles.divider, { backgroundColor: theme.colors.border }]}
                />
              ) : null}
              <TargetRow row={row} windowed={windowed} rangeLabel={rangeLabel} />
            </View>
          ))}
        </View>
      ))}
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
  group: {
    gap: Spacing.one,
  },
  groupLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  row: {
    paddingVertical: Spacing.two,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});

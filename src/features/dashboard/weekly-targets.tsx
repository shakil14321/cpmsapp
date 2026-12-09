import { View, StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTargetsReport } from '@/features/reports/hooks';
import { formatNumber } from '@/lib/utils/format';

export function WeeklyTargets() {
  const report = useTargetsReport({ limit: 50 });

  if (report.isPending) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Loading weekly targets…
        </ThemedText>
      </Card>
    );
  }

  if (report.isError || !report.data || report.data.length === 0) {
    return (
      <Card style={styles.card}>
        <ThemedText type="smallBold">Weekly targets</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          No weekly targets configured yet.
        </ThemedText>
      </Card>
    );
  }

  const rows = report.data;

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Weekly targets</ThemedText>
      {rows.map((row) => {
        const pct = row.target_count > 0
          ? Math.min(100, Math.round((row.achieved / row.target_count) * 100))
          : 0;
        return (
          <View key={row.target_id} style={styles.row}>
            <View style={styles.info}>
              <ThemedText type="small" numberOfLines={1}>
                {row.employee.full_name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {row.department} · {row.start_date} – {row.end_date}
              </ThemedText>
            </View>
            <View style={styles.progress}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${pct}%` },
                  ]}
                />
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {formatNumber(row.achieved)} / {formatNumber(row.target_count)} ({pct}%)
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
    backgroundColor: 'rgba(128,128,128,0.18)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#183447',
  },
});

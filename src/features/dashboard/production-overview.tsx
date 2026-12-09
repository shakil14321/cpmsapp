import { View, StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useProductionReport } from '@/features/reports/hooks';
import { formatNumber } from '@/lib/utils/format';

export function ProductionOverview() {
  const production = useProductionReport();

  if (production.isPending) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Loading production overview…
        </ThemedText>
      </Card>
    );
  }

  if (production.isError || !production.data) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          Production overview is unavailable right now.
        </ThemedText>
      </Card>
    );
  }

  const data = production.data;
  const cuttingTotal = (data.cutting.PENDING ?? 0) + (data.cutting.COMPLETED ?? 0);
  const operatorTotal = (data.operator.PENDING ?? 0) + (data.operator.COMPLETED ?? 0);
  const cuttingPct = cuttingTotal > 0
    ? Math.round(((data.cutting.COMPLETED ?? 0) / cuttingTotal) * 100)
    : 0;
  const operatorPct = operatorTotal > 0
    ? Math.round(((data.operator.COMPLETED ?? 0) / operatorTotal) * 100)
    : 0;

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Production progress</ThemedText>
      <View style={styles.row}>
        <View style={styles.col}>
          <ThemedText type="small" themeColor="textSecondary">
            Cutting
          </ThemedText>
          <ThemedText type="smallBold">{cuttingPct}%</ThemedText>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                { width: `${cuttingPct}%`, backgroundColor: '#183447' },
              ]}
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {formatNumber(data.cutting.COMPLETED ?? 0)} / {formatNumber(cuttingTotal)}
          </ThemedText>
        </View>
        <View style={styles.col}>
          <ThemedText type="small" themeColor="textSecondary">
            Operator
          </ThemedText>
          <ThemedText type="smallBold">{operatorPct}%</ThemedText>
          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                { width: `${operatorPct}%`, backgroundColor: '#F078AC' },
              ]}
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {formatNumber(data.operator.COMPLETED ?? 0)} / {formatNumber(operatorTotal)}
          </ThemedText>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  col: {
    flex: 1,
    gap: Spacing.one,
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
  },
});

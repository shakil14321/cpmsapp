import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { SectionHeader } from '@/components/ui/section-header';
import { Spacing } from '@/constants/theme';
import type { DashboardReport } from '@/features/reports/types';

import { KpiCard } from './kpi-card';
import {
  buildKpiGroups,
  type ProductionReportWithSweeping,
  type ProductionState,
} from './kpi-data';

export interface KpiSectionProps {
  dashboard: DashboardReport;
  production?: ProductionReportWithSweeping;
  productionState: ProductionState;
}

/**
 * Dashboard KPI block: primary figures, the production overview (cutting and
 * sweeping kept apart) and performance. Each group has its own heading and a
 * balanced two-column ring grid.
 */
export function KpiSection({
  dashboard,
  production,
  productionState,
}: KpiSectionProps) {
  const groups = buildKpiGroups({ dashboard, production, productionState });

  return (
    <View style={styles.sections} testID="dashboard-kpi-section">
      {groups.map((group) => (
        <View key={group.key} style={styles.group} testID={`kpi-group-${group.key}`}>
          <SectionHeader title={group.title} subtitle={group.subtitle} />
          <View style={styles.grid}>
            {group.items.map((item) => (
              <View key={item.key} style={styles.gridItem}>
                <KpiCard item={item} />
              </View>
            ))}
          </View>
          {group.footnote ? (
            <ThemedText type="small" themeColor="textTertiary" style={styles.footnote}>
              {group.footnote}
            </ThemedText>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sections: {
    gap: Spacing.four,
  },
  group: {
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  gridItem: {
    width: '48.5%',
  },
  footnote: {
    fontSize: 12,
    lineHeight: 16,
  },
});

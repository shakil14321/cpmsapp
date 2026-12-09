import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { StateView } from '@/components/feedback/screen-states';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useDashboardReport, useProductionReport } from '@/features/reports/hooks';
import { formatNumber } from '@/lib/utils/format';


import { KpiCard } from './kpi-card';
import { DateFilter, type DateRange } from './date-filter';
import { EmployeePerformance } from './employee-performance';
import { ProductionOverview } from './production-overview';
import { WeeklyTargets } from './weekly-targets';
import { RecentOrders } from './recent-orders';
import { QuickActions } from './quick-actions';

/* ------------------------------------------------------------------ */
/* Dashboard screen                                                    */
/* ------------------------------------------------------------------ */

export function DashboardScreen() {
  const { user, can } = useSession();
  const dashboard = useDashboardReport();
  const production = useProductionReport();
  const [dateRange, setDateRange] = useState<DateRange>('today');
  const [refreshing, setRefreshing] = useState(false);

  const canViewOrders = can('orders.view_order');
  const canViewEmployees = can('employees.view_employee');
  const canViewTargets = can('targets.view_targets');

  const refetchAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([dashboard.refetch(), production.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  if (dashboard.isPending) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
        <ThemedText type="small" themeColor="textSecondary">
          Loading statistics…
        </ThemedText>
      </View>
    );
  }

  if (dashboard.isError) {
    return (
      <StateView
        title="Could not load dashboard statistics"
        description={dashboard.error instanceof Error ? dashboard.error.message : undefined}
      >
        <Button
          label="Retry"
          variant="secondary"
          onPress={() => void refetchAll()}
          style={{ marginTop: Spacing.two, minWidth: 160 }}
        />
      </StateView>
    );
  }

  const data = dashboard.data;
  const rate = production.data
    ? `${Math.round(production.data.completion_rate_percent)}%`
    : '—';

  // Date filter note: the existing backend report endpoints do not accept
  // date-range parameters, so the selected filter is recorded in UI state
  // but the underlying data reflects the current database snapshot. See
  // phase3A.md §6 for the limitation and the required backend capability.
  void dateRange;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refetchAll()} />
      }
    >
      <ThemedText style={styles.greeting}>
        Welcome back, {user?.full_name?.split(' ')[0] ?? 'there'}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Live production overview computed from the current database state.
      </ThemedText>

      {/* Date filter */}
      <View style={styles.section}>
        <DateFilter value={dateRange} onChange={setDateRange} />
      </View>

      {/* KPI grid */}
      <View style={styles.grid}>
        <View style={styles.gridItem}>
          <KpiCard
            label="Total orders"
            value={formatNumber(data.orders_total)}
            hint={`${formatNumber(data.orders_by_status.PENDING ?? 0)} pending`}
            variant="total"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Completed today"
            value={formatNumber(data.orders_completed_today)}
            hint="Finished on all departments today"
            variant="completed"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Production staff"
            value={formatNumber(data.active_employees)}
            hint="Active members of production departments"
            variant="employees"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Completion rate"
            value={rate}
            hint="Share of fully completed orders"
            variant="production"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Targets configured"
            value={formatNumber(data.targets_total)}
            variant="total"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Completion credits"
            value={formatNumber(data.completion_credits_total)}
            hint="One credit per department completion"
            variant="employees"
          />
        </View>
      </View>

      {/* Production overview */}
      <ProductionOverview />

      {/* Employee-wise performance */}
      {canViewEmployees ? (
        <View style={styles.section}>
          <ThemedText type="smallBold">Employee-wise order performance</ThemedText>
          <EmployeePerformance
            canView={canViewEmployees}
            onPressEmployee={(id) => router.push(`/employees/${id}` as never)}
          />
        </View>
      ) : null}

      {/* Weekly targets */}
      {canViewTargets ? <WeeklyTargets /> : null}

      {/* Recent orders */}
      <RecentOrders canViewOrders={canViewOrders} />

      {/* Quick actions */}
      <QuickActions />
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Personal dashboard (non-reports accounts)                          */
/* ------------------------------------------------------------------ */

interface QuickLink {
  to: string;
  label: string;
  description: string;
  permissions: string[];
  available: boolean;
}

const QUICK_LINKS: QuickLink[] = [
  {
    to: '/production',
    label: 'My work',
    description: 'Orders assigned to you and their production status.',
    permissions: ['production.update_status'],
    available: true,
  },
  {
    to: '/orders',
    label: 'Orders',
    description: 'Browse the orders your role allows you to see.',
    permissions: ['orders.view_order'],
    available: true,
  },
  {
    to: '/targets',
    label: 'Targets',
    description: 'Track targets and the completion credits you have earned.',
    permissions: ['targets.view_targets'],
    available: true,
  },
  {
    to: '/profile',
    label: 'My profile',
    description: 'Review your account details and change your password.',
    permissions: [],
    available: true,
  },
];

function PersonalDashboard() {
  const { user } = useSession();
  const { canAny } = useSession();

  const links = QUICK_LINKS.filter(
    (link) => link.permissions.length === 0 || canAny(...link.permissions),
  );

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <ThemedText style={styles.greeting}>
        Welcome back, {user?.full_name?.split(' ')[0] ?? 'there'}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Your workspace — only the areas your role allows are shown here.
      </ThemedText>

      <View style={styles.grid}>
        {links.map((link) => (
          <Pressable
            key={link.to}
            disabled={!link.available}
            onPress={() => router.push(link.to as never)}
            style={({ pressed }) => [
              styles.gridItem,
              !link.available && styles.linkDisabled,
              pressed && link.available && styles.linkPressed,
            ]}
          >
            <Card style={styles.quickLinkCard}>
              <View style={styles.quickLinkHeader}>
                <ThemedText type="smallBold">{link.label}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {link.available ? '›' : 'Soon'}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {link.description}
              </ThemedText>
            </Card>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Screen export                                                       */
/* ------------------------------------------------------------------ */

export function DashboardScreenComponent() {
  const { can } = useSession();
  return can('reports.view_reports') ? <DashboardScreen /> : <PersonalDashboard />;
}

export default function DashboardTabScreen() {
  return (
    <View style={styles.screen}>
      <ScreenHeader brand title="Home" subtitle="Production overview" />
      <DashboardScreenComponent />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  scrollContent: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  greeting: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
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
  section: {
    gap: Spacing.two,
  },
  quickLinkCard: {
    padding: Spacing.three,
    gap: Spacing.two,
    minHeight: 118,
  },
  quickLinkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkDisabled: {
    opacity: 0.5,
  },
  linkPressed: {
    opacity: 0.85,
  },
});

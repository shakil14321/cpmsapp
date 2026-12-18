import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { StateView } from '@/components/feedback/screen-states';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/features/auth/session';
import {
  useDashboardReport,
  useEmployeePerformanceReport,
  useProductionReport,
} from '@/features/reports/hooks';

import { DATE_RANGES, DateFilter, type DateRange } from './date-filter';
import { rangeWindow } from './date-range';
import {
  EmployeeFilterBar,
  EmployeePerformanceBody,
  pickEmployee,
} from './employee-performance';
import { KpiSection } from './kpi-section';
import { WeeklyTargets } from './weekly-targets';
import { RecentOrders } from './recent-orders';
import { QuickActions } from './quick-actions';

/* ------------------------------------------------------------------ */
/* Dashboard screen                                                    */
/* ------------------------------------------------------------------ */

/**
 * Position of the date filter among the scroll view's rendered children, which
 * is what `stickyHeaderIndices` counts: greeting, then the date filter. The
 * preceding greeting is always rendered, so the index is stable.
 */
const DATE_FILTER_CHILD_INDEX = 1;

export function DashboardScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { user, can } = useSession();
  const [dateRange, setDateRange] = useState<DateRange>('today');
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // The reports count orders created inside this inclusive window; the preset is
  // resolved once per selection so the query keys stay stable across renders.
  const window = useMemo(() => rangeWindow(dateRange), [dateRange]);
  const rangeOption = DATE_RANGES.find((option) => option.value === dateRange);
  const rangeName = rangeOption ? t(rangeOption.labelKey) : undefined;
  const dashboard = useDashboardReport(window);
  const production = useProductionReport(window);
  // Same window, so the employee card always describes the orders the KPI
  // figures above it are counting.
  const employeeReport = useEmployeePerformanceReport({ limit: 500, ...window });
  const employeeRows = employeeReport.data ?? [];
  // The same employee the card shows, so the targets below describe one person.
  const selectedEmployeeId = pickEmployee(employeeRows, employeeId)?.employee.id ?? null;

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
          {t('dashboard:loadingStatistics')}
        </ThemedText>
      </View>
    );
  }

  if (dashboard.isError) {
    return (
      <StateView
        title={t('dashboard:errorTitle')}
        description={dashboard.error instanceof Error ? dashboard.error.message : undefined}
      >
        <Button
          label={t('common:actions.retry')}
          variant="secondary"
          onPress={() => void refetchAll()}
          style={{ marginTop: Spacing.two, minWidth: 160 }}
        />
      </StateView>
    );
  }

  const data = dashboard.data;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      // Pins the date filter so the range dropdown stays where it is as the
      // cards below it scroll. The employee filter is not pinned.
      stickyHeaderIndices={[DATE_FILTER_CHILD_INDEX]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void refetchAll()} />
      }
    >
      <ThemedText style={styles.greeting}>
        {user?.full_name?.split(' ')[0]
          ? t('dashboard:greeting', { name: user.full_name.split(' ')[0] })
          : t('dashboard:greetingFallback')}
      </ThemedText>

      {/* Date filter: scopes the KPI figures to orders created in the window.
          Pinned, so it carries its own canvas fill and spans the full width of
          the scroll content (which is inset by Spacing.three). */}
      <View
        style={[styles.stickyBar, { backgroundColor: theme.colors.canvas }]}
        testID="date-filter-bar"
      >
        <DateFilter
          value={dateRange}
          onChange={setDateRange}
          isUpdating={dashboard.isFetching || production.isFetching}
        />
      </View>

      {/* KPI section: primary, production overview and performance */}
      <KpiSection
        dashboard={data}
        production={production.data}
        productionState={
          production.isPending ? 'loading' : production.isError ? 'error' : 'ready'
        }
      />

      {/* Employee-wise performance: one employee at a time, same date window.
          Scrolls with the rest of the dashboard — nothing here is pinned. */}
      {canViewEmployees ? (
        <EmployeeFilterBar
          rows={employeeRows}
          selectedId={employeeId}
          onSelect={setEmployeeId}
          isUpdating={employeeReport.isFetching}
        />
      ) : null}
      {canViewEmployees ? (
        <EmployeePerformanceBody
          report={employeeReport}
          employeeId={employeeId}
          // The card's figures come from the orders list, so its drill-down
          // opens that list with the same employee and date window, where the
          // assigned / completed / pending buckets become filters.
          onPressEmployee={
            canViewOrders
              ? (id) =>
                  router.push(
                    {
                      pathname: '/orders/employee',
                      params: { employeeId: id, range: dateRange },
                    } as never,
                  )
              : undefined
          }
        />
      ) : null}

      {/* Targets: same employee and date window as the figures above */}
      {canViewTargets ? (
        <WeeklyTargets
          employeeId={canViewEmployees ? selectedEmployeeId : undefined}
          window={window}
          rangeName={rangeName}
        />
      ) : null}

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
  labelKey: string;
  descriptionKey: string;
  permissions: string[];
  available: boolean;
}

const QUICK_LINKS: QuickLink[] = [
  {
    to: '/production',
    labelKey: 'dashboard:personal.links.myWork',
    descriptionKey: 'dashboard:personal.links.myWorkDescription',
    permissions: ['production.update_status'],
    available: true,
  },
  {
    to: '/orders',
    labelKey: 'dashboard:personal.links.orders',
    descriptionKey: 'dashboard:personal.links.ordersDescription',
    permissions: ['orders.view_order'],
    available: true,
  },
  {
    to: '/targets',
    labelKey: 'dashboard:personal.links.targets',
    descriptionKey: 'dashboard:personal.links.targetsDescription',
    permissions: ['targets.view_targets'],
    available: true,
  },
  {
    to: '/profile',
    labelKey: 'dashboard:personal.links.profile',
    descriptionKey: 'dashboard:personal.links.profileDescription',
    permissions: [],
    available: true,
  },
];

function PersonalDashboard() {
  const { t } = useTranslation();
  const { user } = useSession();
  const { canAny } = useSession();

  const links = QUICK_LINKS.filter(
    (link) => link.permissions.length === 0 || canAny(...link.permissions),
  );

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <ThemedText style={styles.greeting}>
        {user?.full_name?.split(' ')[0]
          ? t('dashboard:greeting', { name: user.full_name.split(' ')[0] })
          : t('dashboard:greetingFallback')}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t('dashboard:personal.description')}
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
                <ThemedText type="smallBold">{t(link.labelKey)}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {link.available ? '›' : t('common:labels.comingSoon')}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {t(link.descriptionKey)}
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
  const { t } = useTranslation();
  return (
    <View style={styles.screen}>
      <ScreenHeader brand title={t('navigation:tabs.home')} subtitle={t('dashboard:kpi.groups.production')} />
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
  stickyBar: {
    marginHorizontal: -Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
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

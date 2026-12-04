import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { StateView } from '@/components/feedback/screen-states';
import { ScreenHeader } from '@/components/layout/screen-header';
import { OverallStatusBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { OVERALL_STATUS_META } from '@/constants/status';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import {
  useDashboardReport,
  useProductionReport,
} from '@/features/reports/hooks';
import { formatNumber, humanize } from '@/lib/utils/format';
import type { OverallStatus } from '@/lib/api/types';

/* ------------------------------------------------------------------ */
/* Shared building blocks                                             */
/* ------------------------------------------------------------------ */

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <Card style={styles.kpi}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.kpiLabel}>
        {label.toUpperCase()}
      </ThemedText>
      <ThemedText style={styles.kpiValue}>{value}</ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {hint}
        </ThemedText>
      ) : null}
    </Card>
  );
}

function SectionCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card style={styles.sectionCard}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitles}>
          <ThemedText type="smallBold">{title}</ThemedText>
          {description ? (
            <ThemedText type="small" themeColor="textSecondary">
              {description}
            </ThemedText>
          ) : null}
        </View>
        {action}
      </View>
      {children}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Reports variant                                                     */
/* ------------------------------------------------------------------ */

const STATUS_ORDER: OverallStatus[] = ['PENDING', 'IN_PROGRESS', 'COMPLETED'];

function OrdersByStatusCard({ data }: { data: Record<string, number> }) {
  const entries = STATUS_ORDER.map((status) => ({
    status,
    value: data[status] ?? 0,
  })).filter((entry) => entry.value > 0);
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);

  return (
    <SectionCard
      title="Orders by status"
      description="Overall order status across the whole system."
    >
      {total === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No orders recorded yet — charts appear once orders exist.
        </ThemedText>
      ) : (
        <View style={styles.chartBlock}>
          <View style={styles.stackedBar}>
            {entries.map((entry) => (
              <View
                key={entry.status}
                style={{
                  flex: entry.value / total,
                  backgroundColor: OVERALL_STATUS_META[entry.status]?.color ?? '#94A3B8',
                }}
              />
            ))}
          </View>
          <View style={styles.legend}>
            {entries.map((entry) => (
              <View key={entry.status} style={styles.legendRow}>
                <View
                  style={[
                    styles.legendDot,
                    {
                      backgroundColor:
                        OVERALL_STATUS_META[entry.status]?.color ?? '#94A3B8',
                    },
                  ]}
                />
                <ThemedText type="small" themeColor="textSecondary" style={styles.legendLabel}>
                  {OVERALL_STATUS_META[entry.status]?.label ?? humanize(entry.status)}
                </ThemedText>
                <ThemedText type="smallBold">{formatNumber(entry.value)}</ThemedText>
              </View>
            ))}
          </View>
        </View>
      )}
    </SectionCard>
  );
}

function DepartmentBarsCard({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, value]) => value), 1);

  return (
    <SectionCard
      title="Employees by department"
      description="Live department memberships of active accounts."
    >
      {entries.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No department memberships yet.
        </ThemedText>
      ) : (
        <View style={styles.chartBlock}>
          {entries.map(([code, value]) => (
            <View key={code} style={styles.barRow}>
              <ThemedText type="small" themeColor="textSecondary" style={styles.barLabel}>
                {humanize(code)}
              </ThemedText>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(4, (value / max) * 100)}%` },
                  ]}
                />
              </View>
              <ThemedText type="smallBold" style={styles.barValue}>
                {formatNumber(value)}
              </ThemedText>
            </View>
          ))}
        </View>
      )}
    </SectionCard>
  );
}

function RecentOrdersCard({
  orders,
  canViewOrders,
}: {
  orders: {
    id: string;
    order_number: string;
    overall_status: OverallStatus;
    cutting_man: { full_name: string } | null;
    operator: { full_name: string } | null;
  }[];
  canViewOrders: boolean;
}) {
  return (
    <SectionCard
      title="Recent orders"
      description="The five most recently created orders."
      action={
        canViewOrders ? (
          <Pressable onPress={() => router.push('/orders')} hitSlop={8}>
            <ThemedText type="small" style={styles.linkText}>
              View all
            </ThemedText>
          </Pressable>
        ) : undefined
      }
    >
      {orders.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No orders yet.
        </ThemedText>
      ) : (
        <View style={styles.list}>
          {orders.map((order) => (
            <View key={order.id} style={styles.listRow}>
              <View style={styles.listRowText}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {order.order_number}
                </ThemedText>
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  numberOfLines={1}
                >
                  {order.cutting_man?.full_name ?? 'Unassigned'} ·{' '}
                  {order.operator?.full_name ?? 'Unassigned'}
                </ThemedText>
              </View>
              <OverallStatusBadge status={order.overall_status} />
            </View>
          ))}
        </View>
      )}
    </SectionCard>
  );
}

function RolesCard({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  return (
    <SectionCard
      title="Employees by role"
      description="Active holders of each RBAC role."
    >
      {entries.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No role assignments yet.
        </ThemedText>
      ) : (
        <View style={styles.list}>
          {entries.map(([code, value]) => (
            <View key={code} style={styles.listRow}>
              <View style={[styles.chip, { backgroundColor: 'rgba(60,135,247,0.12)' }]}>
                <ThemedText type="small" style={styles.chipText}>
                  {humanize(code)}
                </ThemedText>
              </View>
              <ThemedText type="smallBold">{formatNumber(value)}</ThemedText>
            </View>
          ))}
        </View>
      )}
    </SectionCard>
  );
}

/** Full statistical dashboard for accounts holding `reports.view_reports`. */
function ReportsDashboard() {
  const { user, can } = useSession();
  const dashboard = useDashboardReport();
  const production = useProductionReport();
  const [refreshing, setRefreshing] = useState(false);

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

      {/* KPI grid */}
      <View style={styles.grid}>
        <View style={styles.gridItem}>
          <KpiCard
            label="Total orders"
            value={formatNumber(data.orders_total)}
            hint={`${formatNumber(data.orders_by_status.PENDING ?? 0)} pending`}
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Completed today"
            value={formatNumber(data.orders_completed_today)}
            hint="Finished on all departments today"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Production staff"
            value={formatNumber(data.active_employees)}
            hint="Active members of production departments"
          />
        </View>
        <View style={styles.gridItem}>
          <KpiCard label="Completion rate" value={rate} hint="Share of fully completed orders" />
        </View>
        <View style={styles.gridItem}>
          <KpiCard label="Targets configured" value={formatNumber(data.targets_total)} />
        </View>
        <View style={styles.gridItem}>
          <KpiCard
            label="Completion credits"
            value={formatNumber(data.completion_credits_total)}
            hint="One credit per department completion"
          />
        </View>
      </View>

      <OrdersByStatusCard data={data.orders_by_status} />
      <DepartmentBarsCard data={data.employees_by_department} />
      <RecentOrdersCard
        orders={data.recent_orders}
        canViewOrders={can('orders.view_order')}
      />
      <RolesCard data={data.employees_by_role} />

      {production.isError ? (
        <View style={styles.alert}>
          <ThemedText type="small" style={styles.alertText}>
            Completion rate is unavailable right now.
          </ThemedText>
        </View>
      ) : null}
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Personal variant                                                     */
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
    to: '/tasks',
    label: 'Tasks',
    description: 'Work through the task queues for your department.',
    permissions: ['tasks.view_tasks'],
    available: false,
  },
  {
    to: '/targets',
    label: 'Targets',
    description: 'Track targets and the completion credits you have earned.',
    permissions: ['targets.view_targets'],
    available: false,
  },
  {
    to: '/employees',
    label: 'Employees',
    description: 'View the employees your role allows you to see.',
    permissions: ['employees.view_employee'],
    available: false,
  },
  {
    to: '/profile',
    label: 'My profile',
    description: 'Review your account details and change your password.',
    permissions: [],
    available: true,
  },
];

/** Landing page for accounts that may not read the operational reports. */
function PersonalDashboard() {
  const { user } = useSession();
  const { canAny } = useSession();

  const links = QUICK_LINKS.filter(
    (link) => link.permissions.length === 0 || canAny(...link.permissions),
  );
  const hasOperationalDestination = links.some(
    (link) => link.permissions.length > 0 && link.available,
  );

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <ThemedText style={styles.greeting}>
        Welcome back, {user?.full_name?.split(' ')[0] ?? 'there'}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Your workspace — only the areas your role allows are shown here.
      </ThemedText>

      {!hasOperationalDestination ? (
        <View style={styles.alert}>
          <ThemedText type="small" style={styles.alertText}>
            No operational permissions are assigned to your account yet. Ask an
            administrator to assign a role; you can still review your profile.
          </ThemedText>
        </View>
      ) : null}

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
/* Screen                                                               */
/* ------------------------------------------------------------------ */

/**
 * Permission-aware dashboard: reports holders get the statistical variant,
 * everyone else gets a personal workspace instead of a denial wall.
 */
export function DashboardScreen() {
  const { can } = useSession();
  return can('reports.view_reports') ? <ReportsDashboard /> : <PersonalDashboard />;
}

/** Tab screen: header + dashboard content. */
export default function DashboardTabScreen() {
  return (
    <View style={styles.screen}>
      <ScreenHeader title="Dashboard" />
      <DashboardScreen />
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
  kpi: {
    padding: Spacing.three,
    gap: Spacing.one,
    minHeight: 104,
  },
  kpiLabel: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
  },
  sectionCard: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  sectionTitles: {
    flex: 1,
    gap: 2,
  },
  chartBlock: {
    gap: Spacing.two,
  },
  stackedBar: {
    flexDirection: 'row',
    height: 18,
    borderRadius: Spacing.one,
    overflow: 'hidden',
    gap: 2,
  },
  legend: {
    gap: Spacing.one,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    flex: 1,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  barLabel: {
    width: 84,
  },
  barTrack: {
    flex: 1,
    height: 12,
    borderRadius: Spacing.one,
    backgroundColor: 'rgba(128,128,128,0.18)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#3C87F7',
    borderRadius: Spacing.one,
  },
  barValue: {
    width: 40,
    textAlign: 'right',
  },
  list: {
    gap: Spacing.two,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  listRowText: {
    flex: 1,
    gap: 2,
  },
  linkText: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  chip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.one,
  },
  chipText: {
    color: '#3C87F7',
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

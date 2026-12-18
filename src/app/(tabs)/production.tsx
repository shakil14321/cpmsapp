import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AuthenticatedImage } from '@/components/shared/authenticated-image';
import {
  OverallStatusBadge,
  ProductionStatusBadge,
} from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useTheme } from '@/hooks/use-theme';
import { BulkActionsDialog } from '@/features/orders/components/bulk-actions-dialog';
import { CompleteButton } from '@/features/orders/components/complete-button';
import { useOrders } from '@/features/orders/hooks';
import type {
  Order,
  SelectionResolveInput,
  WorkScope,
} from '@/features/orders/types';
import { departmentStatus, myDepartments } from '@/features/orders/utils';
import { enumLabel } from '@/i18n/labels';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 10;
/** One permission-scoped fetch; the "mine" slice is derived from assignments. */
const FETCH_SIZE = 100;

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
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

function SelectBox({
  checked,
  onPress,
  label,
}: {
  checked: boolean;
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={8}
      style={[styles.selectBox, checked && styles.selectBoxChecked]}
    >
      {checked ? (
        <ThemedText type="small" style={styles.selectMark}>✓</ThemedText>
      ) : null}
    </Pressable>
  );
}

function ScopeChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Show ${label.toLowerCase()} work`}
      style={[styles.scopeChip, active && styles.scopeChipActive]}
    >
      <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** One assigned order with a completion control per department owned by the user. */
function AssignmentCard({
  order,
  userId,
  selected,
  onToggle,
  selectable,
}: {
  order: Order;
  userId: string;
  selected: boolean;
  onToggle: () => void;
  selectable: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const departments = myDepartments(order, userId);
  const image = order.generated_image ?? order.original_image;

  return (
    <Card style={styles.card}>
      <View style={styles.imageWrap}>
        <AuthenticatedImage
          src={image}
          version={order.updated_at}
          style={styles.thumb}
          accessibilityLabel={t('production:orderCardA11y', { number: order.order_number })}
        />
        {selectable ? (
          <View style={[styles.checkOverlay, { backgroundColor: theme.colors.surface }]}>
            <SelectBox
              checked={selected}
              onPress={onToggle}
              label={t('production:selectOrder', { number: order.order_number })}
            />
          </View>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('production:openOrder', { number: order.order_number })}
        onPress={() => router.push(`/orders/${order.id}` as Href)}
        style={({ pressed }) => (pressed ? styles.pressed : undefined)}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitles}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {order.order_number}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('production:updated', { date: formatDate(order.updated_at) })}
            </ThemedText>
          </View>
          <OverallStatusBadge status={order.overall_status} />
        </View>
      </Pressable>

      {departments.map((department) => (
        <View key={department} style={styles.departmentRow}>
          <View style={styles.departmentInfo}>
            <ThemedText type="small" themeColor="textSecondary">
              {enumLabel('department', department)}
            </ThemedText>
            <ProductionStatusBadge status={departmentStatus(order, department)} />
          </View>
          <CompleteButton order={order} department={department} />
        </View>
      ))}
    </Card>
  );
}

/**
 * The queue itself.
 *
 * Split from the query states so no hook is called conditionally: this
 * component only ever renders once the order list has loaded.
 */
function MyWorkQueue({
  orders,
  totalCount,
  userId,
  refreshing,
  onRefresh,
}: {
  orders: Order[];
  totalCount: number;
  userId: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useTranslation();
  const { can } = useSession();
  const [scope, setScope] = useState<WorkScope>('active');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [bulkMode, setBulkMode] = useState<'status' | 'assign' | null>(null);

  const mine = useMemo(
    () => orders.filter((order) => myDepartments(order, userId).length > 0),
    [orders, userId],
  );
  const filtered = useMemo(
    () =>
      scope === 'active'
        ? mine.filter((order) => order.overall_status !== 'COMPLETED')
        : mine,
    [mine, scope],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const selectable = can('production.update_status') || can('orders.assign_order');
  const visibleIds = visible.map((order) => order.id);
  const selectedVisible = visibleIds.filter((id) => selected.has(id)).length;
  const allVisibleSelected = visibleIds.length > 0 && selectedVisible === visibleIds.length;

  const toggleSelected = (id: string) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleVisible = () => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelected(new Set(filtered.map((order) => order.id)));
  };

  const pending = filtered.filter((order) =>
    myDepartments(order, userId).some(
      (department) => departmentStatus(order, department) === 'PENDING',
    ),
  ).length;

  const departmentLabels = Array.from(
    new Set(mine.flatMap((order) => myDepartments(order, userId))),
  ).map((department) => enumLabel('department', department));

  return (
    <>
    <FlatList
      data={visible}
      keyExtractor={(order) => order.id}
      renderItem={({ item }) => (
        <AssignmentCard
          order={item}
          userId={userId}
          selected={selected.has(item.id)}
          onToggle={() => toggleSelected(item.id)}
          selectable={selectable}
        />
      )}
      contentContainerStyle={styles.listContent}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      ListHeaderComponent={
        <View style={styles.header}>
          <View style={styles.grid}>
            <View style={styles.gridItem}>
              <KpiCard label={t('production:kpi.assigned')} value={formatNumber(mine.length)} />
            </View>
            <View style={styles.gridItem}>
              <KpiCard
                label={t('production:kpi.awaiting')}
                value={formatNumber(pending)}
                hint={t('production:kpi.awaitingHint')}
              />
            </View>
            <View style={styles.gridItemWide}>
              <KpiCard
                label={t('production:kpi.departments')}
                value={departmentLabels.join(' · ') || '—'}
                hint={t('production:kpi.departmentsHint')}
              />
            </View>
          </View>

          <View style={styles.scopeRow}>
            <ScopeChip
              label={t('production:scope.active')}
              active={scope === 'active'}
              onPress={() => {
                setScope('active');
                setPage(1);
              }}
            />
            <ScopeChip
              label={t('production:scope.all')}
              active={scope === 'all'}
              onPress={() => {
                setScope('all');
                setPage(1);
              }}
            />
          </View>

          {selectable ? (
            <View style={styles.selectionBar}>
              <SelectBox
                checked={allVisibleSelected}
                onPress={toggleVisible}
                label={t('production:selectAllAssignments')}
              />
              <ThemedText type="small" themeColor="textSecondary" style={styles.selectionLabel}>
                {selected.size > 0
                  ? t('common:actions.selectedCount', { count: formatNumber(selected.size) })
                  : t('common:actions.selectAllOnPage')}
              </ThemedText>
              {selected.size < filtered.length ? (
                <Pressable onPress={selectAllFiltered} accessibilityRole="button">
                  <ThemedText type="small" style={styles.refresh}>
                    {t('production:selectAllCount', { count: formatNumber(filtered.length) })}
                  </ThemedText>
                </Pressable>
              ) : null}
              {selected.size > 0 ? (
                <Pressable
                  onPress={() => setSelected(new Set())}
                  accessibilityRole="button"
                >
                  <ThemedText type="small" style={styles.refresh}>{t('common:actions.clear')}</ThemedText>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {selected.size > 0 ? (
            <View style={styles.bulkRow}>
              {can('production.update_status') ? (
                <Button
                  label={t('production:bulkUpdateStatus')}
                  variant="secondary"
                  onPress={() => setBulkMode('status')}
                  style={styles.bulkButton}
                />
              ) : null}
              {can('orders.assign_order') ? (
                <Button
                  label={t('production:bulkAssign')}
                  variant="secondary"
                  onPress={() => setBulkMode('assign')}
                  style={styles.bulkButton}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <StateView
            title={
              scope === 'active' ? t('production:emptyActiveTitle') : t('production:emptyAllTitle')
            }
            description={
              scope === 'active'
                ? t('production:emptyActiveDescription')
                : t('production:emptyAllDescription')
            }
          />
        </View>
      }
      ListFooterComponent={
        <View style={styles.footer}>
          {filtered.length > 0 ? (
            <View style={styles.pagination}>
              <Button
                label={t('common:actions.previous')}
                variant="secondary"
                disabled={currentPage <= 1}
                onPress={() => setPage(Math.max(1, currentPage - 1))}
                style={styles.pageButton}
              />
              <ThemedText type="small" themeColor="textSecondary">
                {t('common:states.pageOf', { page: formatNumber(currentPage), total: formatNumber(totalPages) })}
              </ThemedText>
              <Button
                label={t('common:actions.next')}
                variant="secondary"
                disabled={currentPage >= totalPages}
                onPress={() => setPage(currentPage + 1)}
                style={styles.pageButton}
              />
            </View>
          ) : null}

          {totalCount > orders.length ? (
            <View style={styles.alert}>
              <ThemedText type="small" style={styles.alertText}>
                {t('production:truncatedNote', {
                  shown: formatNumber(orders.length),
                  total: formatNumber(totalCount),
                })}
              </ThemedText>
            </View>
          ) : null}
        </View>
      }
    />

    {bulkMode ? (
      <BulkActionsDialog
        visible
        mode={bulkMode}
        onClose={() => setBulkMode(null)}
        count={selected.size}
        selection={{
          mode: 'ids',
          ids: Array.from(selected).sort(),
        } satisfies SelectionResolveInput}
        params={{}}
        onCompleted={() => setSelected(new Set())}
      />
    ) : null}
    </>
  );
}

function MyWork() {
  const { t } = useTranslation();
  const { user } = useSession();
  const [refreshing, setRefreshing] = useState(false);

  // The backend only accepts created_at, order_number and overall_status for
  // ordering; `-updated_at` is rejected with a 400.
  const params = useMemo(
    () => ({ page_size: FETCH_SIZE, ordering: '-created_at' }),
    [],
  );
  const query = useOrders(params);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={t('production:title')}
        subtitle={t('production:subtitle')}
        right={
          <Pressable
            onPress={() => void query.refetch()}
            disabled={query.isFetching}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('production:refreshA11y')}
          >
            <ThemedText type="small" themeColor="text" style={styles.refresh}>
              {query.isFetching ? t('common:actions.refreshing') : t('common:actions.refresh')}
            </ThemedText>
          </Pressable>
        }
      />

      {query.isPending ? (
        <LoadingView label={t('production:loading')} />
      ) : query.isError ? (
        <StateView
          title={t('production:errorTitle')}
          description={errorMessage(query.error)}
        >
          <Button
            label={t('common:actions.retry')}
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : !user ? (
        <StateView
          title={t('production:identityUnavailable')}
          description={t('production:identityUnavailableDescription')}
        />
      ) : (
        <MyWorkQueue
          orders={query.data.results}
          totalCount={query.data.count}
          userId={user.id}
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
        />
      )}
    </View>
  );
}

/**
 * My work tab — the queue of orders assigned to the signed-in employee.
 *
 * The list is fetched once per permission scope and the "mine" slice is derived
 * from the current assignee pointers, exactly like the web page: an employee's
 * `orders.view_order` scope may return more orders than they are assigned to.
 * Completion credits and the overall status are decided by the backend.
 */
export default function ProductionTabScreen() {
  return (
    <RequirePermission permissions={['production.update_status']}>
      <MyWork />
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  refresh: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  listContent: {
    flexGrow: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  header: {
    gap: Spacing.three,
    paddingBottom: Spacing.two,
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
  gridItemWide: {
    width: '100%',
  },
  kpi: {
    padding: Spacing.three,
    gap: Spacing.one,
    minHeight: 96,
  },
  kpiLabel: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  scopeRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  scopeChip: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
    backgroundColor: 'rgba(128,128,128,0.16)',
  },
  scopeChipActive: {
    backgroundColor: 'rgba(60,135,247,0.22)',
  },
  selectBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(128,128,128,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBoxChecked: {
    backgroundColor: '#3C87F7',
    borderColor: '#3C87F7',
  },
  selectMark: {
    color: '#ffffff',
    fontWeight: '700',
    lineHeight: 16,
  },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  selectionLabel: {
    flexGrow: 1,
  },
  bulkRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  bulkButton: {
    flex: 1,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  imageWrap: {
    position: 'relative',
  },
  thumb: {
    width: '100%',
    height: 168,
    borderRadius: Spacing.three,
  },
  checkOverlay: {
    position: 'absolute',
    top: Spacing.two,
    left: Spacing.two,
    borderRadius: Spacing.two,
    padding: Spacing.one,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  cardTitles: {
    flex: 1,
    gap: 2,
  },
  departmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.35)',
    padding: Spacing.three,
  },
  departmentInfo: {
    gap: Spacing.one,
  },
  empty: {
    flex: 1,
    minHeight: 220,
  },
  footer: {
    gap: Spacing.three,
    paddingTop: Spacing.three,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  pageButton: {
    minWidth: 104,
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
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
  pressed: {
    opacity: 0.85,
  },
});

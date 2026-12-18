import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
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

import { ChoiceRow } from '@/components/ui/choice-row';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { BulkActionsDialog } from '@/features/orders/components/bulk-actions-dialog';
import { useOrders, useResolvedSelection } from '@/features/orders/hooks';
import {
  clearSelection,
  createSelection,
  isOrderSelected,
  pageSelectionState,
  selectAllMatching,
  selectedCount,
  selectionFiltersKey,
  setOrdersSelected,
  toggleOrder,
  withFilters,
  type SelectionState,
} from '@/features/orders/selection';
import type {
  Order,
  OrderListParams,
  SelectionResolveInput,
} from '@/features/orders/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useTheme } from '@/hooks/use-theme';
import { enumLabel } from '@/i18n/labels';
import { errorMessage } from '@/lib/api/errors';
import type {
  OverallStatus,
  ProductionStatus,
} from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 20;

const OVERALL_FILTERS: Array<{ value: OverallStatus; labelKey: string }> = [
  { value: 'PENDING', labelKey: 'statuses:overall.PENDING' },
  { value: 'IN_PROGRESS', labelKey: 'statuses:overall.IN_PROGRESS' },
  { value: 'COMPLETED', labelKey: 'statuses:overall.COMPLETED' },
];

const CUTTING_FILTERS: Array<{ value: ProductionStatus; labelKey: string }> = [
  { value: 'PENDING', labelKey: 'statuses:production.PENDING' },
  { value: 'COMPLETED', labelKey: 'statuses:production.COMPLETED' },
];

const OPERATOR_FILTERS: Array<{ value: ProductionStatus; labelKey: string }> = [
  { value: 'PENDING', labelKey: 'statuses:production.PENDING' },
  { value: 'COMPLETED', labelKey: 'statuses:production.COMPLETED' },
];

const SORTS: { value: string; labelKey: string }[] = [
  { value: '-created_at', labelKey: 'orders:sort.newest' },
  { value: 'created_at', labelKey: 'orders:sort.oldest' },
  { value: 'order_number', labelKey: 'orders:sort.numberAsc' },
  { value: '-order_number', labelKey: 'orders:sort.numberDesc' },
  { value: 'overall_status', labelKey: 'orders:sort.status' },
];

function SelectionCheck({
  checked,
  onPress,
  label,
}: {
  checked: boolean;
  onPress: () => void;
  label: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      hitSlop={8}
      style={[
        styles.checkbox,
        {
          borderColor: checked ? '#3C87F7' : theme.backgroundSelected,
          backgroundColor: checked ? '#3C87F7' : 'transparent',
        },
      ]}
    >
      {checked ? <ThemedText type="small" style={styles.checkmark}>✓</ThemedText> : null}
    </Pressable>
  );
}

/** One order row: thumbnail, assignments, derived statuses and selection. */
function OrderRow({
  order,
  selected,
  onToggle,
  selectable,
}: {
  order: Order;
  selected: boolean;
  onToggle: () => void;
  selectable: boolean;
}) {
  const { t } = useTranslation();
  const image = order.generated_image ?? order.original_image;

  return (
    <View style={styles.rowWrapper}>
      <Card style={styles.row}>
        {selectable ? (
          <View style={styles.checkColumn}>
            <SelectionCheck
              checked={selected}
              onPress={onToggle}
              label={t('orders:selectOrder', { number: order.order_number })}
            />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('orders:openOrder', { number: order.order_number })}
          onPress={() => router.push(`/orders/${order.id}` as Href)}
          style={({ pressed }) => [styles.rowBodyPressable, pressed && styles.pressed]}
        >
          <AuthenticatedImage
            src={image}
            version={order.updated_at}
            style={styles.thumb}
            accessibilityLabel={t('orders:orderCardA11y', { number: order.order_number })}
          />
          <View style={styles.rowBody}>
            <View style={styles.rowHeader}>
              <ThemedText type="smallBold" numberOfLines={1} style={styles.rowNumber}>
                {order.order_number}
              </ThemedText>
              <OverallStatusBadge status={order.overall_status} />
            </View>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {order.cutting_man?.full_name ?? t('common:labels.unassigned')} ·{' '}
              {order.operator?.full_name ?? t('common:labels.unassigned')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatDate(order.created_at)}
            </ThemedText>
            <View style={styles.rowStatuses}>
              <ThemedText type="small" themeColor="textSecondary">{t('common:labels.cutting')}</ThemedText>
              <ProductionStatusBadge status={order.cutting_status} />
              <ThemedText type="small" themeColor="textSecondary">{t('common:labels.operator')}</ThemedText>
              <ProductionStatusBadge status={order.operator_status} />
            </View>
          </View>
        </Pressable>
      </Card>
    </View>
  );
}

function OrdersList() {
  const { t } = useTranslation();
  const { can } = useSession();
  const [search, setSearch] = useState('');
  const [overallStatus, setOverallStatus] = useState<OverallStatus | undefined>();
  const [cuttingStatus, setCuttingStatus] = useState<ProductionStatus | undefined>();
  const [operatorStatus, setOperatorStatus] = useState<ProductionStatus | undefined>();
  const [ordering, setOrdering] = useState('-created_at');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [bulkMode, setBulkMode] = useState<'status' | 'assign' | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const params = useMemo<OrderListParams>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering,
      search: debouncedSearch || undefined,
      overall_status: overallStatus,
      cutting_status: cuttingStatus,
      operator_status: operatorStatus,
    }),
    [page, ordering, debouncedSearch, overallStatus, cuttingStatus, operatorStatus],
  );

  const query = useOrders(params);
  const orders = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const filters = useMemo<OrderListParams>(
    () => ({
      search: debouncedSearch || undefined,
      overall_status: overallStatus,
      cutting_status: cuttingStatus,
      operator_status: operatorStatus,
      ordering,
    }),
    [debouncedSearch, overallStatus, cuttingStatus, operatorStatus, ordering],
  );
  const filtersKey = selectionFiltersKey(filters);

  const [selection, setSelection] = useState<SelectionState>(() =>
    createSelection(filtersKey),
  );
  const activeSelection = withFilters(selection, filtersKey);
  const pageIds = useMemo(() => orders.map((order) => order.id), [orders]);
  const pageSelection = pageSelectionState(activeSelection, pageIds);

  const selectionInput = useMemo<SelectionResolveInput>(
    () =>
      activeSelection.mode === 'matching'
        ? {
            mode: 'matching',
            excluded_ids: Array.from(activeSelection.excluded).sort(),
          }
        : { mode: 'ids', ids: Array.from(activeSelection.ids) },
    [activeSelection],
  );

  // Only "all matching" needs a server round-trip; explicit ids are counted
  // locally (the bulk endpoint re-validates them).
  const resolved = useResolvedSelection(
    filters,
    selectionInput,
    activeSelection.mode === 'matching',
  );

  const selectedTotal =
    activeSelection.mode === 'matching'
      ? (resolved.data?.count ?? selectedCount(activeSelection, count))
      : activeSelection.ids.size;

  const toggle = useCallback(
    (id: string) => {
      setSelection((previous) => toggleOrder(withFilters(previous, filtersKey), id));
    },
    [filtersKey],
  );

  const setPageSelected = useCallback(
    (next: boolean) => {
      setSelection((previous) =>
        setOrdersSelected(withFilters(previous, filtersKey), pageIds, next),
      );
    },
    [filtersKey, pageIds],
  );

  const hasFilters = Boolean(
    debouncedSearch || overallStatus || cuttingStatus || operatorStatus,
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setOverallStatus(undefined);
    setCuttingStatus(undefined);
    setOperatorStatus(undefined);
    setPage(1);
  };

  const canBulkStatus = can('production.update_status');
  const canBulkAssign = can('orders.assign_order');

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={t('orders:title')}
        subtitle={
          query.data
            ? t('orders:orderCount', { count, formattedCount: formatNumber(count) })
            : t('common:actions.loading')
        }
        right={
          <>
            <Pressable
              onPress={() => void query.refetch()}
              disabled={query.isFetching}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('orders:refreshA11y')}
            >
              <ThemedText type="small" themeColor="text" style={styles.link}>
                {query.isFetching ? t('common:actions.refreshing') : t('common:actions.refresh')}
              </ThemedText>
            </Pressable>
            {can('orders.create_order') ? (
              <Pressable
                onPress={() => router.push('/orders/new' as Href)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('orders:create')}
              >
                <ThemedText type="small" themeColor="text" style={styles.link}>
                  {t('common:actions.new')}
                </ThemedText>
              </Pressable>
            ) : null}
          </>
        }
      />

      <View style={styles.toolbar}>
        <TextField
          label={t('orders:searchLabel')}
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t('orders:searchPlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ChoiceRow
          label={t('common:labels.overall')}
          options={OVERALL_FILTERS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
          value={overallStatus}
          onChange={(value) => {
            setOverallStatus(value);
            setPage(1);
          }}
        />
        <ChoiceRow
          label={t('common:labels.cutting')}
          options={CUTTING_FILTERS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
          value={cuttingStatus}
          onChange={(value) => {
            setCuttingStatus(value);
            setPage(1);
          }}
        />
        <ChoiceRow
          label={t('common:labels.operator')}
          options={OPERATOR_FILTERS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
          value={operatorStatus}
          onChange={(value) => {
            setOperatorStatus(value);
            setPage(1);
          }}
        />
        <ChoiceRow
          label={t('common:labels.sort')}
          options={SORTS.map((option) => ({ value: option.value, label: t(option.labelKey) }))}
          value={ordering}
          onChange={(value) => {
            setOrdering(value);
            setPage(1);
          }}
        />
        {hasFilters ? (
          <Pressable onPress={resetFilters} accessibilityRole="button">
            <ThemedText type="small" style={styles.link}>{t('common:actions.clearFilters')}</ThemedText>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.selectionBar}>
        <SelectionCheck
          checked={pageSelection === 'all'}
          onPress={() => setPageSelected(pageSelection !== 'all')}
          label={t('orders:bulk.selectPage')}
        />
        <ThemedText type="small" themeColor="textSecondary" style={styles.selectionLabel}>
          {selectedTotal > 0
            ? t('common:actions.selectedCount', { count: formatNumber(selectedTotal) })
            : t('common:actions.selectAllOnPage')}
        </ThemedText>
        {selectedTotal > 0 && activeSelection.mode === 'ids' && count > orders.length ? (
          <Pressable
            onPress={() => setSelection(selectAllMatching(activeSelection))}
            accessibilityRole="button"
          >
            <ThemedText type="small" style={styles.link}>
              {t('orders:bulk.selectAllMatching', { count: formatNumber(count) })}
            </ThemedText>
          </Pressable>
        ) : null}
        {selectedTotal > 0 ? (
          <Pressable
            onPress={() => setSelection(clearSelection(activeSelection))}
            accessibilityRole="button"
          >
            <ThemedText type="small" style={styles.link}>{t('common:actions.clear')}</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {selectedTotal > 0 ? (
        <View style={styles.bulkRow}>
          {canBulkStatus ? (
            <Button
              label={t('orders:bulk.updateStatus')}
              variant="secondary"
              onPress={() => setBulkMode('status')}
              style={styles.bulkButton}
            />
          ) : null}
          {canBulkAssign ? (
            <Button
              label={t('orders:bulk.assign')}
              variant="secondary"
              onPress={() => setBulkMode('assign')}
              style={styles.bulkButton}
            />
          ) : null}
        </View>
      ) : null}

      {query.isPending ? (
        <LoadingView label={t('orders:loading')} />
      ) : query.isError ? (
        <StateView
          title={t('orders:errorTitle')}
          description={errorMessage(query.error)}
        >
          <Button
            label={t('common:actions.retry')}
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(order) => order.id}
          renderItem={({ item }) => (
            <OrderRow
              order={item}
              selected={isOrderSelected(activeSelection, item.id)}
              onToggle={() => toggle(item.id)}
              selectable={canBulkStatus || canBulkAssign}
            />
          )}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={hasFilters ? t('orders:emptyFilteredTitle') : t('orders:emptyTitle')}
                description={
                  hasFilters
                    ? t('orders:emptyFilteredDescription')
                    : t('orders:emptyDescription')
                }
              />
            </View>
          }
          ListFooterComponent={
            count > 0 ? (
              <View style={styles.pagination}>
                <Button
                  label={t('common:actions.previous')}
                  variant="secondary"
                  disabled={page <= 1 || query.isFetching}
                  onPress={() => setPage((current) => Math.max(1, current - 1))}
                  style={styles.pageButton}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  {t('common:states.pageOf', { page: formatNumber(page), total: formatNumber(totalPages) })}
                </ThemedText>
                <Button
                  label={t('common:actions.next')}
                  variant="secondary"
                  disabled={!query.data?.next || query.isFetching}
                  onPress={() => setPage((current) => current + 1)}
                  style={styles.pageButton}
                />
              </View>
            ) : undefined
          }
        />
      )}

      {bulkMode ? (
        <BulkActionsDialog
          visible
          mode={bulkMode}
          onClose={() => setBulkMode(null)}
          count={selectedTotal}
          selection={selectionInput}
          params={filters}
          onCompleted={() => setSelection(clearSelection(activeSelection))}
        />
      ) : null}
    </View>
  );
}

/**
 * Orders tab — scoped, searchable list with filters, sorting and bulk actions.
 *
 * Visibility is decided by the backend (`orders_for_user`); the screen only
 * forwards filters. Hiding actions is a usability affordance, not security.
 */
export default function OrdersTabScreen() {
  return (
    <RequirePermission permissions={['orders.view_order']}>
      <OrdersList />
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  link: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  toolbar: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.one,
  },
  selectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  selectionLabel: {
    flexGrow: 1,
  },
  bulkRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  bulkButton: {
    flex: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: '#ffffff',
    fontWeight: '700',
    lineHeight: 16,
  },
  listContent: {
    flexGrow: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  rowWrapper: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
  },
  checkColumn: {
    paddingRight: Spacing.one,
  },
  rowBodyPressable: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.three,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: Spacing.two,
  },
  rowBody: {
    flex: 1,
    gap: Spacing.half,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowNumber: {
    flex: 1,
  },
  rowStatuses: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginTop: Spacing.half,
  },
  empty: {
    flex: 1,
    minHeight: 280,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  pageButton: {
    minWidth: 104,
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
  pressed: {
    opacity: 0.85,
  },
});

import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import {
  OverallStatusBadge,
  ProductionStatusBadge,
} from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceRow } from '@/components/ui/choice-row';
import { Spacing } from '@/constants/theme';
import {
  DATE_RANGES,
  DateFilter,
  type DateRange,
} from '@/features/dashboard/date-filter';
import { rangeLabel, rangeWindow } from '@/features/dashboard/date-range';
import { useEmployee } from '@/features/employees/hooks';
import { useOrders } from '@/features/orders/hooks';
import type {
  Order,
  OrderListParams,
  OrderStatusBucket,
} from '@/features/orders/types';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 20;

/** The three figures the dashboard's employee card shows, as list filters. */
const BUCKETS: { value: OrderStatusBucket; label: string }[] = [
  { value: 'assigned', label: 'Assigned' },
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
];

/** Route params may arrive as arrays; take the first value. */
function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Accept only a known preset; anything else falls back to Today. */
function asRange(value: string | undefined): DateRange {
  return DATE_RANGES.some((range) => range.value === value)
    ? (value as DateRange)
    : 'today';
}

function OrderRow({ order }: { order: Order }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open order ${order.order_number}`}
      onPress={() => router.push(`/orders/${order.id}` as Href)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.row}>
        <View style={styles.rowHeader}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.rowNumber}>
            {order.order_number}
          </ThemedText>
          <OverallStatusBadge status={order.overall_status} />
        </View>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          Cutting: {order.cutting_man?.full_name ?? 'Unassigned'} · Operator:{' '}
          {order.operator?.full_name ?? 'Unassigned'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatDate(order.created_at)}
        </ThemedText>
        <View style={styles.statusRow}>
          <ThemedText type="small" themeColor="textSecondary">
            Cutting
          </ThemedText>
          <ProductionStatusBadge status={order.cutting_status} />
          <ThemedText type="small" themeColor="textSecondary">
            Operator
          </ThemedText>
          <ProductionStatusBadge status={order.operator_status} />
        </View>
      </Card>
    </Pressable>
  );
}

/**
 * One employee's orders, opened from the dashboard's employee card.
 *
 * The card counted orders assigned to the person inside the dashboard's date
 * window, so this page starts with the same employee and window and lets the
 * caller switch between the assigned / completed / pending buckets. The
 * backend applies both filters to the already access-scoped list, so the counts
 * here match the card for the same window.
 */
function EmployeeOrders() {
  const params = useLocalSearchParams<{ employeeId?: string; range?: string }>();
  const employeeId = firstParam(params.employeeId);
  const rangeParam = firstParam(params.range);

  const [bucket, setBucket] = useState<OrderStatusBucket>('assigned');
  // The dashboard passes its active window, so the list opens on the same
  // range the card was counting; the caller can then pick another preset.
  const [range, setRange] = useState<DateRange>(() => asRange(rangeParam));
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const window = useMemo(() => rangeWindow(range), [range]);
  const employee = useEmployee(employeeId);

  const queryParams = useMemo<OrderListParams>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering: '-created_at',
      employee_id: employeeId,
      status_bucket: bucket,
      start_date: window.start_date,
      end_date: window.end_date,
    }),
    [page, employeeId, bucket, window],
  );
  const query = useOrders(queryParams);

  const orders = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const title = employee.data?.full_name ?? 'Employee orders';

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
      <Stack.Screen options={{ title }} />

      <View style={styles.filters}>
        <ChoiceRow
          label="Status"
          options={BUCKETS}
          value={bucket}
          onChange={(next) => {
            setBucket(next);
            setPage(1);
          }}
        />
        <DateFilter
          value={range}
          onChange={(next) => {
            setRange(next);
            setPage(1);
          }}
          isUpdating={query.isFetching}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {rangeLabel(range)} · {formatNumber(count)}{' '}
          {count === 1 ? 'order' : 'orders'}
        </ThemedText>
      </View>

      {query.isPending ? (
        <LoadingView label="Loading orders…" />
      ) : query.isError ? (
        <StateView
          title="Could not load orders"
          description={errorMessage(query.error)}
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(order) => order.id}
          renderItem={({ item }) => <OrderRow order={item} />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title="No orders in this range"
                description={`No ${bucket} orders for this employee in ${rangeLabel(range)}.`}
              />
            </View>
          }
          ListFooterComponent={
            count > PAGE_SIZE ? (
              <View style={styles.pagination}>
                <Button
                  label="Previous"
                  variant="secondary"
                  disabled={page <= 1 || query.isFetching}
                  onPress={() => setPage((current) => Math.max(1, current - 1))}
                  style={styles.pageButton}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Page {page} of {totalPages}
                </ThemedText>
                <Button
                  label="Next"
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
    </View>
  );
}

export default function EmployeeOrdersScreen() {
  return (
    <RequirePermission permissions={['orders.view_order']}>
      <EmployeeOrders />
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  filters: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  listContent: {
    flexGrow: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  row: {
    gap: Spacing.half,
    padding: Spacing.three,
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
  statusRow: {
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

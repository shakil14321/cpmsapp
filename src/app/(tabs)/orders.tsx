import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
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
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useOrders } from '@/features/orders/hooks';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import type { Order, OrderListParams } from '@/features/orders/types';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api/errors';
import type { OverallStatus } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 20;
const ORDERING = '-created_at';

const OVERALL_FILTERS: { value?: OverallStatus; label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
];

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Filter: ${label}`}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.backgroundSelected : theme.backgroundElement,
        },
      ]}
    >
      <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** One order row: generated card thumbnail, assignments and derived statuses. */
function OrderRow({ order }: { order: Order }) {
  const image = order.generated_image ?? order.original_image;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open order ${order.order_number}`}
      onPress={() => router.push(`/orders/${order.id}` as Href)}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
    >
      <Card style={styles.row}>
        <AuthenticatedImage
          src={image}
          version={order.updated_at}
          style={styles.thumb}
          accessibilityLabel={`Order card for ${order.order_number}`}
        />
        <View style={styles.rowBody}>
          <View style={styles.rowHeader}>
            <ThemedText type="smallBold" numberOfLines={1} style={styles.rowNumber}>
              {order.order_number}
            </ThemedText>
            <OverallStatusBadge status={order.overall_status} />
          </View>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {order.cutting_man?.full_name ?? 'Unassigned'} ·{' '}
            {order.operator?.full_name ?? 'Unassigned'}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatDate(order.created_at)}
          </ThemedText>
          <View style={styles.rowStatuses}>
            <ThemedText type="small" themeColor="textSecondary">
              Cutting
            </ThemedText>
            <ProductionStatusBadge status={order.cutting_status} />
            <ThemedText type="small" themeColor="textSecondary">
              Operator
            </ThemedText>
            <ProductionStatusBadge status={order.operator_status} />
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

function OrdersList() {
  const { can } = useSession();
  const [search, setSearch] = useState('');
  const [overallStatus, setOverallStatus] = useState<OverallStatus | undefined>(
    undefined,
  );
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  // A stable params object: the query key is derived from it, and changing the
  // page or a filter must produce exactly one new key.
  const params = useMemo<OrderListParams>(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering: ORDERING,
      search: debouncedSearch || undefined,
      overall_status: overallStatus,
    }),
    [page, debouncedSearch, overallStatus],
  );

  const query = useOrders(params);
  const [refreshing, setRefreshing] = useState(false);

  const orders = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters = Boolean(debouncedSearch || overallStatus);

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
        title="Orders"
        subtitle={
          query.data
            ? `${formatNumber(count)} order${count === 1 ? '' : 's'}`
            : 'Loading…'
        }
        right={
          <>
            <Pressable
              onPress={() => void query.refetch()}
              disabled={query.isFetching}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Refresh orders"
            >
              <ThemedText type="small" style={styles.refresh}>
                {query.isFetching ? 'Refreshing…' : 'Refresh'}
              </ThemedText>
            </Pressable>
            {can('orders.create_order') ? (
              <Pressable
                onPress={() => router.push('/orders/new' as Href)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Create order"
              >
                <ThemedText type="small" style={styles.refresh}>
                  New
                </ThemedText>
              </Pressable>
            ) : null}
          </>
        }
      />

      <View style={styles.toolbar}>
        <TextField
          label="Search"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Order number, cutting man, operator…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {OVERALL_FILTERS.map((filter) => (
            <FilterChip
              key={filter.label}
              label={filter.label}
              active={overallStatus === filter.value}
              onPress={() => {
                setOverallStatus(filter.value);
                setPage(1);
              }}
            />
          ))}
        </ScrollView>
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
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={
                  hasFilters ? 'No orders match these filters' : 'No orders yet'
                }
                description={
                  hasFilters
                    ? 'Try a different search term or clear the status filter.'
                    : 'Orders appear here once they are created on the web app.'
                }
              />
            </View>
          }
          ListFooterComponent={
            count > 0 ? (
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

/**
 * Orders tab — permission-scoped, searchable and filterable order list.
 *
 * Visibility is decided by the backend (`orders_for_user`); the screen only
 * forwards the caller's filters. Hiding the tab is a usability affordance, not
 * a security boundary.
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
  refresh: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  toolbar: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  filters: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
  },
  listContent: {
    flexGrow: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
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

/**
 * TanStack Query bindings for the order endpoints.
 *
 * Query keys follow the web app (`["orders", ...]`) so the same invalidations
 * keep every derived view consistent: a status change affects the order list,
 * the My Work queue, tasks, reports and targets.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { ordersApi } from './api';
import type {
  BatchOrderCreateInput,
  CombinedOrderCreateInput,
  Order,
  OrderCreateInput,
  OrderListParams,
  StatusUpdateInput,
} from './types';

export const orderKeys = {
  all: ['orders'] as const,
  list: (params: OrderListParams) => ['orders', 'list', params] as const,
  detail: (id: string) => ['orders', 'detail', id] as const,
};

export function useOrders(params: OrderListParams) {
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: () => ordersApi.list(params),
    // Keep the current page visible while the next one loads (no flash).
    placeholderData: (previous) => previous,
  });
}

export function useOrder(id: string | undefined) {
  return useQuery({
    queryKey: orderKeys.detail(id ?? ''),
    queryFn: () => ordersApi.get(id as string),
    enabled: Boolean(id),
  });
}

/** Invalidate every derived view of an order (and the dashboard aggregates). */
function invalidateOrderViews(
  queryClient: ReturnType<typeof useQueryClient>,
  id?: string,
) {
  void queryClient.invalidateQueries({ queryKey: ['orders'] });
  if (id) void queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
  void queryClient.invalidateQueries({ queryKey: ['tasks'] });
  void queryClient.invalidateQueries({ queryKey: ['reports'] });
  void queryClient.invalidateQueries({ queryKey: ['targets'] });
}

/**
 * One department's status update.
 *
 * The response is the authoritative order, so the detail cache is replaced
 * directly instead of waiting for a refetch.
 */
export function useUpdateOrderStatus(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: StatusUpdateInput) => ordersApi.updateStatus(id, input),
    onSuccess: (order: Order) => {
      queryClient.setQueryData(orderKeys.detail(id), order);
      invalidateOrderViews(queryClient, id);
    },
  });
}

/** Single-image create: one order, its own Task. */
export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: OrderCreateInput) => ordersApi.create(input),
    onSuccess: (order: Order) => invalidateOrderViews(queryClient, order.id),
  });
}

/** Separate mode: one request, one Task, one independent order per image. */
export function useCreateBatchOrders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BatchOrderCreateInput) => ordersApi.createBatch(input),
    onSuccess: () => invalidateOrderViews(queryClient),
  });
}

/** Combined mode: several images as one order. */
export function useCreateCombinedOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CombinedOrderCreateInput) =>
      ordersApi.createCombined(input),
    onSuccess: (order: Order) => invalidateOrderViews(queryClient, order.id),
  });
}

/** Delays a rapidly changing value (search input) before it hits the API. */export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

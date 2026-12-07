/**
 * TanStack Query bindings for the order endpoints.
 *
 * Query keys follow the web app (`['orders', ...]`, `['tasks', ...]`) so the
 * same invalidations keep every derived view consistent.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ordersApi } from './api';
import type {
  AssignInput,
  BatchOrderCreateInput,
  BulkAssignInput,
  BulkStatusInput,
  CombinedOrderCreateInput,
  ImagePreviewInput,
  NoteCreateInput,
  Order,
  OrderCreateInput,
  OrderListParams,
  SelectionResolveInput,
  StatusUpdateInput,
  TaskListParams,
  UploadFile,
} from './types';

export const orderKeys = {
  all: ['orders'] as const,
  list: (params: OrderListParams) => ['orders', 'list', params] as const,
  detail: (id: string) => ['orders', 'detail', id] as const,
  assignments: (id: string, page: number) =>
    ['orders', 'detail', id, 'assignments', page] as const,
  history: (id: string, page: number) =>
    ['orders', 'detail', id, 'history', page] as const,
  notes: (id: string, page: number) =>
    ['orders', 'detail', id, 'notes', page] as const,
};

export const taskKeys = {
  all: ['tasks'] as const,
  list: (params: TaskListParams) => ['tasks', 'list', params] as const,
  detail: (id: string) => ['tasks', 'detail', id] as const,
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

export function useListTasks(params: TaskListParams = {}) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => ordersApi.listTasks(params),
    placeholderData: (previous) => previous,
  });
}

export function useTask(id: string | undefined) {
  return useQuery({
    queryKey: taskKeys.detail(id ?? ''),
    queryFn: () => ordersApi.getTask(id as string),
    enabled: Boolean(id),
  });
}

/**
 * Authoritative count for a selection.
 *
 * Only "all matching orders" needs this; explicit ids are counted locally, but
 * the resolution still validates that every id is inside the caller's scope.
 */
export function useResolvedSelection(
  params: OrderListParams,
  input: SelectionResolveInput,
  enabled = true,
) {
  return useQuery({
    queryKey: ['orders', 'selection', params, input] as const,
    queryFn: () => ordersApi.selection(params, input),
    enabled,
  });
}

export function useOrderAssignments(id: string, page: number, enabled = true) {
  return useQuery({
    queryKey: orderKeys.assignments(id, page),
    queryFn: () => ordersApi.assignments(id, { page, page_size: 10 }),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useOrderHistory(id: string, page: number, enabled = true) {
  return useQuery({
    queryKey: orderKeys.history(id, page),
    queryFn: () => ordersApi.history(id, { page, page_size: 10 }),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function useOrderNotes(id: string, page: number, enabled = true) {
  return useQuery({
    queryKey: orderKeys.notes(id, page),
    queryFn: () => ordersApi.notes(id, { page, page_size: 10 }),
    enabled,
    placeholderData: (previous) => previous,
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

/** Server-rendered card preview; creates no records. */
export function usePreviewOrderCard() {
  return useMutation({
    mutationFn: (input: ImagePreviewInput) => ordersApi.previewImage(input),
  });
}

export function useUpdateOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { order_number?: string; original_image?: UploadFile }) =>
      ordersApi.update(id, input),
    onSuccess: (order: Order) => {
      queryClient.setQueryData(orderKeys.detail(id), order);
      invalidateOrderViews(queryClient, id);
    },
  });
}

export function useAddOrderImages(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (images: UploadFile[]) => ordersApi.addImages(id, images),
    onSuccess: () => invalidateOrderViews(queryClient, id),
  });
}

export function useReplaceOrderImage(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ imageId, file }: { imageId: string; file: UploadFile }) =>
      ordersApi.replaceImage(id, imageId, file),
    onSuccess: () => invalidateOrderViews(queryClient, id),
  });
}

export function useDeleteOrderImage(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) => ordersApi.deleteImage(id, imageId),
    onSuccess: () => invalidateOrderViews(queryClient, id),
  });
}

export function useAssignOrder(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AssignInput) => ordersApi.assign(id, input),
    onSuccess: (order: Order) => {
      queryClient.setQueryData(orderKeys.detail(id), order);
      invalidateOrderViews(queryClient, id);
    },
  });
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

/** Bulk status update across a resolved selection. */
export function useBulkUpdateStatus(params: OrderListParams) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkStatusInput) => ordersApi.bulkStatus(params, input),
    onSuccess: () => invalidateOrderViews(queryClient),
  });
}

/** Bulk assignment across a resolved selection. */
export function useBulkAssign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkAssignInput) => ordersApi.bulkAssign(input),
    onSuccess: () => invalidateOrderViews(queryClient),
  });
}

export function useCreateOrderNote(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: NoteCreateInput) => ordersApi.createNote(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['orders', 'detail', id, 'notes'],
      });
    },
  });
}

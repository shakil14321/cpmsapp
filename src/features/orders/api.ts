/**
 * Order endpoints (read + one department status update).
 *
 * Routes come from `pms/backend/config/api_urls.py`:
 *   GET              /orders/                (paginated, permission-scoped)
 *   GET              /orders/{id}/
 *   PATCH            /orders/{id}/status/    (one department's status)
 *
 * The list is scoped server-side by `orders_for_user` (admins: all; employees:
 * currently assigned only), so the client never filters for visibility.
 */
import { get, patch, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { Order, OrderListParams, StatusUpdateInput } from './types';

/** Base path for one order, shared by the detail query and the status action. */
export const orderPath = (id: string) => `/orders/${id}/`;

export const ordersApi = {
  /** GET /orders/ — results are scoped by `orders.view_order` for the caller. */
  list: (params: OrderListParams = {}) =>
    get<Paginated<Order>>('/orders/', pruneParams({ ...params })),

  /** GET /orders/{id}/ — 404 when the record is outside the caller's scope. */
  get: (id: string) => get<Order>(orderPath(id)),

  /**
   * PATCH /orders/{id}/status/ — one department's status.
   *
   * A request equal to the current status is an accepted no-op (no history row,
   * no credit). The overall order status is recalculated server-side; the
   * response is the refreshed `OrderSerializer` payload.
   */
  updateStatus: (id: string, input: StatusUpdateInput) =>
    patch<Order>(`${orderPath(id)}status/`, input),
};

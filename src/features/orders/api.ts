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
import { get, patch, post, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type {
  BatchOrderCreateInput,
  BatchOrderCreateResult,
  CombinedOrderCreateInput,
  Order,
  OrderCreateInput,
  OrderListParams,
  StatusUpdateInput,
  UploadFile,
} from './types';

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

  /**
   * POST /orders/ — multipart: order number, one original card image and the
   * two assignees. Statuses and the overall status are derived by the backend.
   */
  create: (input: OrderCreateInput) =>
    post<Order>(
      '/orders/',
      orderForm(input, [input.original_image], 'original_image'),
    ),

  /**
   * POST /orders/batch/ — several independent orders under ONE Task.
   *
   * One request creates exactly one Task for the submission, then one order per
   * image. Per-item failures are reported without discarding the successes.
   */
  createBatch: (input: BatchOrderCreateInput) => {
    const form = new FormData();
    for (const number of input.order_numbers) form.append('order_numbers', number);
    for (const image of input.images) form.append('images', appendable(image));
    form.append('cutting_man', input.cutting_man);
    form.append('operator', input.operator);
    return post<BatchOrderCreateResult>('/orders/batch/', form);
  },

  /**
   * POST /orders/combined/ — several images as ONE order.
   *
   * The only path where one order owns more than one image.
   */
  createCombined: (input: CombinedOrderCreateInput) =>
    post<Order>(
      '/orders/combined/',
      orderForm(input, input.images, 'images'),
    ),
};

/**
 * React Native's FormData takes `{ uri, name, type }` for a file part, but the
 * DOM typings only describe `Blob`. The cast is the standard native bridge for
 * multipart uploads; axios recognises the FormData instance and leaves it alone.
 */
function appendable(file: UploadFile): Blob {
  return file as unknown as Blob;
}

/**
 * Multipart body for the single / combined create endpoints.
 *
 * The single-image endpoint takes `original_image`; the combined endpoint takes
 * a repeated `images` field even when only one image is attached, so the field
 * name is explicit rather than inferred from the image count.
 */
function orderForm(
  input: { order_number: string; cutting_man: string; operator: string },
  images: UploadFile[],
  field: 'original_image' | 'images',
): FormData {
  const form = new FormData();
  form.append('order_number', input.order_number);
  for (const image of images) form.append(field, appendable(image));
  form.append('cutting_man', input.cutting_man);
  form.append('operator', input.operator);
  return form;
}

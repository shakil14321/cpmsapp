/**
 * Order and Task endpoints.
 *
 * Routes come from `pms/backend/config/api_urls.py`; every endpoint is scoped and
 * authorized server-side. The client never filters for visibility and never
 * assumes how many orders a selection covers.
 */
import { fetch as expoFetch } from 'expo/fetch';
import { Directory, File, Paths } from 'expo-file-system';

import {
  del,
  fetchAuthenticatedImage,
  get,
  patch,
  post,
  pruneParams,
  resolveMediaUrl,
} from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { tokenStore } from '@/lib/api/tokens';
import type { Paginated } from '@/lib/api/types';

import type {
  AssignInput,
  AssignmentHistoryEntry,
  BatchOrderCreateInput,
  BatchOrderCreateResult,
  BulkAssignInput,
  BulkAssignResult,
  BulkStatusInput,
  BulkStatusResult,
  CombinedOrderCreateInput,
  ImagePreviewInput,
  NoteCreateInput,
  Order,
  OrderCreateInput,
  OrderImage,
  OrderListParams,
  OrderNote,
  OrderUpdateInput,
  SelectionResolution,
  SelectionResolveInput,
  StatusHistoryEntry,
  StatusUpdateInput,
  TaskDetails,
  TaskListParams,
  TaskSummary,
  UploadFile,
} from './types';

/** Base path for one order, shared by the detail query and the actions. */
export const orderPath = (id: string) => `/orders/${id}/`;
export const taskPath = (id: string) => `/tasks/${id}/`;

export const ordersApi = {
  /** GET /orders/ — results are scoped by `orders.view_order` for the caller. */
  list: (params: OrderListParams = {}) =>
    get<Paginated<Order>>('/orders/', pruneParams({ ...params })),

  /** GET /orders/{id}/ — 404 when the record is outside the caller's scope. */
  get: (id: string) => get<Order>(orderPath(id)),

  /**
   * POST /orders/selection/ — resolves a selection and returns the
   * authoritative count. Filters travel as query params for "all matching".
   */
  selection: (params: OrderListParams, input: SelectionResolveInput) =>
    post<SelectionResolution>('/orders/selection/', input, {
      params: pruneParams({ ...params }),
    }),

  /** POST /orders/bulk-status/ — one department status across a selection. */
  bulkStatus: (params: OrderListParams, input: BulkStatusInput) =>
    post<BulkStatusResult>('/orders/bulk-status/', input, {
      params: pruneParams({ ...params }),
    }),

  /** POST /orders/bulk-assign/ — one employee across a selection. */
  bulkAssign: (input: BulkAssignInput) =>
    post<BulkAssignResult>('/orders/bulk-assign/', input),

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
    post<Order>('/orders/combined/', orderForm(input, input.images, 'images')),

  /**
   * POST /orders/preview-image/ — the server-rendered card.
   *
   * Creates no records. React Native's axios has no usable Blob response, so the
   * bytes are fetched with `expo/fetch` and written to the cache; the returned
   * `file://` URI can be rendered directly.
   */
  previewImage: (input: ImagePreviewInput): Promise<string> => {
    const form = new FormData();
    form.append('order_number', input.order_number);
    form.append('original_image', appendable(input.original_image));
    form.append('cutting_man', input.cutting_man);
    form.append('operator', input.operator);
    return requestPreview(form);
  },

  /** GET /orders/{id}/images/ — authoritative image list. */
  images: (id: string) => get<OrderImage[]>(`${orderPath(id)}images/`),

  /** POST /orders/{id}/images/ — append images to this same order. */
  addImages: (id: string, images: UploadFile[]) => {
    const form = new FormData();
    for (const image of images) form.append('images', appendable(image));
    return post<OrderImage[]>(`${orderPath(id)}images/`, form);
  },

  /** PATCH /orders/{id}/images/{imageId}/ — replace one original. */
  replaceImage: (id: string, imageId: string, file: UploadFile) => {
    const form = new FormData();
    form.append('original_image', appendable(file));
    return patch<OrderImage>(`${orderPath(id)}images/${imageId}/`, form);
  },

  /** DELETE /orders/{id}/images/{imageId}/ — never removes the last image. */
  deleteImage: (id: string, imageId: string) =>
    del<void>(`${orderPath(id)}images/${imageId}/`),

  /** PATCH /orders/{id}/ — metadata and/or a replacement first image. */
  update: (id: string, input: OrderUpdateInput) => {
    if (input.original_image) {
      const form = new FormData();
      if (input.order_number !== undefined) {
        form.append('order_number', input.order_number);
      }
      form.append('original_image', appendable(input.original_image));
      return patch<Order>(orderPath(id), form);
    }
    return patch<Order>(orderPath(id), {
      ...(input.order_number !== undefined
        ? { order_number: input.order_number }
        : {}),
    });
  },

  /** PATCH /orders/{id}/assign/ — appends immutable assignment history. */
  assign: (id: string, input: AssignInput) =>
    patch<Order>(`${orderPath(id)}assign/`, input),

  /** GET /orders/{id}/assignments/ — newest first. */
  assignments: (id: string, params?: { page?: number; page_size?: number }) =>
    get<Paginated<AssignmentHistoryEntry>>(
      `${orderPath(id)}assignments/`,
      pruneParams({ ...params }),
    ),

  /**
   * PATCH /orders/{id}/status/ — one department's status. A request equal to the
   * current status is an accepted no-op (no history row, no credit).
   */
  updateStatus: (id: string, input: StatusUpdateInput) =>
    patch<Order>(`${orderPath(id)}status/`, input),

  /** GET /orders/{id}/history/ — immutable status history, newest first. */
  history: (id: string, params?: { page?: number; page_size?: number }) =>
    get<Paginated<StatusHistoryEntry>>(
      `${orderPath(id)}history/`,
      pruneParams({ ...params }),
    ),

  /** GET /orders/{id}/notes/ */
  notes: (id: string, params?: { page?: number; page_size?: number }) =>
    get<Paginated<OrderNote>>(
      `${orderPath(id)}notes/`,
      pruneParams({ ...params }),
    ),

  /** POST /orders/{id}/notes/ */
  createNote: (id: string, input: NoteCreateInput) =>
    post<OrderNote>(`${orderPath(id)}notes/`, input),

  /** GET /tasks/ — list every Task visible to the caller. */
  listTasks: (params: TaskListParams = {}) =>
    get<Paginated<TaskSummary>>('/tasks/', pruneParams({ ...params })),

  /** GET /tasks/{id}/ — includes every order of the Task. */
  getTask: (id: string) => get<TaskDetails>(taskPath(id)),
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
 * Multipart body for the single / combined / preview endpoints.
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

const PREVIEW_DIR = 'poms-previews';

/**
 * Fetch a rendered preview with the bearer token and cache it.
 *
 * A preview is regenerated from the same inputs, so a stable file name per input
 * combination is enough; the caller also appends the timestamp of the picked
 * asset in the query when it wants a fresh render.
 */
async function requestPreview(form: FormData): Promise<string> {
  await tokenStore.ready();
  const token = tokenStore.access;
  const response = await expoFetch(resolveMediaUrl('/api/v1/orders/preview-image/'), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!response.ok) {
    let detail = 'The preview could not be generated.';
    try {
      const payload = (await response.json()) as {
        detail?: unknown;
        errors?: Record<string, unknown>;
      };
      if (typeof payload.detail === 'string') detail = payload.detail;
      else if (payload.errors) {
        const first = Object.values(payload.errors)[0];
        if (typeof first === 'string') detail = first;
      }
    } catch {
      // Non-JSON error body: keep the generic message.
    }
    throw new ApiError({ message: detail, status: response.status });
  }
  const directory = new Directory(Paths.cache, PREVIEW_DIR);
  if (!directory.exists) directory.create();
  const file = new File(directory, `preview-${Date.now()}.png`);
  await file.write(await response.bytes());
  return file.uri;
}

/**
 * Save an authenticated image to the cache with a readable name.
 *
 * Returns the local `file://` URI. Callers offer it through the platform share
 * sheet rather than pretending a plain URL can be opened without the token.
 */
export async function downloadAuthenticatedMedia(
  url: string,
  filename: string,
): Promise<string> {
  const source = await fetchAuthenticatedImage(
    url.includes('?') ? `${url}&download=1` : `${url}?download=1`,
  );
  const directory = new Directory(Paths.cache, 'poms-downloads');
  if (!directory.exists) directory.create();
  const target = new File(directory, filename);
  const sourceFile = new File(source);
  if (target.exists) target.delete();
  sourceFile.copy(target);
  return target.uri;
}

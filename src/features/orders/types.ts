/**
 * Order payload types.
 *
 * Mirrors `apps.orders.serializers.OrderSerializer` / `OrderImageSerializer`
 * and `apps.production.serializers.StatusUpdateSerializer`. The backend is the
 * authority for every derived value (statuses, overall status, assignees).
 */
import type {
  DepartmentCode,
  OverallStatus,
  ProductionStatus,
  UserRef,
} from '@/lib/api/types';

/** `apps.orders.serializers.OrderImageSerializer`. */
export interface OrderImage {
  id: string;
  /** Zero-based display order within the order. */
  position: number;
  /** Client filename captured at upload time (display context only). */
  original_filename: string;
  /** Permission-checked API path, never a public media URL. */
  original_image: string | null;
  generated_image: string | null;
  created_at: string;
}

/** `apps.orders.serializers.OrderSerializer` (read-only). */
export interface Order {
  id: string;
  order_number: string;
  /**
   * First image URLs, kept for historical single-image consumers. Use
   * `images` for the authoritative list.
   */
  original_image: string | null;
  generated_image: string | null;
  /** One row for a separate order, several for a combined order. */
  images: OrderImage[];
  image_count: number;
  cutting_man: UserRef | null;
  operator: UserRef | null;
  cutting_status: ProductionStatus;
  operator_status: ProductionStatus;
  overall_status: OverallStatus;
  created_by: UserRef | null;
  created_at: string;
  updated_at: string;
  /** Grouping task, or null for legacy orders. */
  task: string | null;
}

/**
 * Query parameters accepted by `GET /orders/`.
 *
 * `page_size` defaults to 20 and is capped at 200 server-side; `ordering`
 * accepts `created_at`, `order_number` and `overall_status` (prefix `-` for
 * descending).
 */
export interface OrderListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  overall_status?: OverallStatus;
  cutting_status?: ProductionStatus;
  operator_status?: ProductionStatus;
}

/** `apps.production.serializers.StatusUpdateSerializer`. */
export interface StatusUpdateInput {
  status: ProductionStatus;
  /**
   * Only used by accounts holding `production.update_status` at scope ALL
   * (administrators must name the department). For employees the backend
   * derives it from their assignment.
   */
  department?: DepartmentCode;
  note?: string;
}

/** Client-side scope toggle for the My Work queue. */
export type WorkScope = 'active' | 'all';

/**
 * Creation modes exposed by the backend.
 *
 * - `single`   → `POST /orders/`         one image, one order
 * - `separate` → `POST /orders/batch/`   one order per image, grouped by one Task
 * - `combined` → `POST /orders/combined/` several images, one order
 */
export type CreationMode = 'single' | 'separate' | 'combined';

/**
 * A picked image ready for multipart upload.
 *
 * React Native's FormData accepts this shape for a file part; TypeScript's DOM
 * `FormData` types only describe `Blob`, so the append is cast at the call site.
 */
export interface UploadFile {
  /** Local `file://` URI from the image picker. */
  uri: string;
  name: string;
  type: string;
}

export interface OrderCreateInput {
  order_number: string;
  original_image: UploadFile;
  cutting_man: string;
  operator: string;
}

/** POST /orders/batch/ — several independent orders under one Task. */
export interface BatchOrderCreateInput {
  /** `order_numbers[i]` belongs to `images[i]`; same length, same order. */
  order_numbers: string[];
  images: UploadFile[];
  cutting_man: string;
  operator: string;
}

/** POST /orders/combined/ — several images as ONE order. */
export interface CombinedOrderCreateInput {
  order_number: string;
  images: UploadFile[];
  cutting_man: string;
  operator: string;
}

/** One item the backend could not create; the rest of the batch still commits. */
export interface BatchOrderFailure {
  /** Position in the submitted `order_numbers` / `images` arrays. */
  index: number;
  order_number: string;
  detail: string;
}

/** `apps.orders.serializers.BatchOrderCreateResultSerializer`. */
export interface BatchOrderCreateResult {
  /** The single Task grouping this submission, or null when nothing succeeded. */
  task: { id: string; task_number: string } | null;
  orders: Order[];
  failures: BatchOrderFailure[];
}

/**
 * Order payload types.
 *
 * Mirrors `apps.orders.serializers` and `apps.production.serializers`. The
 * backend is the authority for every derived value (statuses, overall status,
 * assignees, credits).
 */
import type {
  DepartmentCode,
  NoteDepartment,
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
  /**
   * Changes when this image's original or generated card is replaced, so it is
   * the per-image cache-busting version for `AuthenticatedImage`.
   */
  updated_at: string;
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
 * Bucket used by the employee drill-down: every order assigned to the person,
 * only the completed ones, or only the still-pending ones. The backend applies
 * `pending` as "assigned but not overall-completed", matching the card figure.
 */
export type OrderStatusBucket = 'assigned' | 'completed' | 'pending';

/**
 * Query parameters accepted by `GET /orders/`.
 *
 * `page_size` defaults to 20 and is capped at 200 server-side; `ordering`
 * accepts `created_at`, `order_number` and `overall_status` (prefix `-` for
 * descending). The employee, creation-window and bucket filters drive the
 * drill-down opened from the dashboard's employee card.
 */
export interface OrderListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  overall_status?: OverallStatus;
  cutting_status?: ProductionStatus;
  operator_status?: ProductionStatus;
  /** Only orders currently assigned to this employee (cutting or operator). */
  employee_id?: string;
  /** Inclusive creation-date window (`YYYY-MM-DD`). */
  start_date?: string;
  end_date?: string;
  status_bucket?: OrderStatusBucket;
}

/** Explicit id set, or every order matching the active filters. */
export type SelectionMode = 'ids' | 'matching';

export interface SelectionResolveInput {
  mode: SelectionMode;
  ids?: string[];
  excluded_ids?: string[];
  include_ids?: boolean;
}

/** `apps.orders.serializers.OrderSelectionSerializer`. */
export interface SelectionResolution {
  mode: SelectionMode;
  /** Authoritative, server-computed count. Never trust a client total. */
  count: number;
  ids: string[];
  rejected_ids: string[];
  truncated: boolean;
}

export interface BulkStatusInput {
  selection: SelectionResolveInput;
  department: DepartmentCode;
  status: ProductionStatus;
  note?: string;
}

export interface BulkAssignInput {
  selection: SelectionResolveInput;
  department: DepartmentCode;
  employee_id: string;
}

export interface BulkFailure {
  order_id: string;
  detail: string;
}

export interface BulkStatusResult {
  total: number;
  updated: number;
  /** Orders already at the requested status (accepted no-ops). */
  unchanged: number;
  /** Orders the caller could not act on; never silently ignored. */
  skipped: number;
  failures: BulkFailure[];
}

export interface BulkAssignResult {
  total: number;
  updated: number;
  unchanged: number;
  skipped: number;
  failures: BulkFailure[];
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

/** POST /orders/preview-image/ — renders a card without creating anything. */
export interface ImagePreviewInput {
  order_number: string;
  original_image: UploadFile;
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
  task: TaskSummary | null;
  orders: Order[];
  failures: BatchOrderFailure[];
}

export interface TaskListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  creation_mode?: CreationMode;
}

export interface TaskSummary {
  id: string;
  task_number: string;
  creation_mode: CreationMode;
  order_count: number;
  total_images: number;
  aggregate_status: OverallStatus;
  created_by: UserRef | null;
  created_at: string;
}

export interface TaskDetails extends TaskSummary {
  orders: Order[];
}

/** `apps.orders.serializers.AssignmentHistorySerializer`. */
export interface AssignmentHistoryEntry {
  id: number;
  department: DepartmentCode;
  previous_employee: UserRef | null;
  new_employee: UserRef;
  assigned_by: UserRef | null;
  assigned_at: string;
}

/** `apps.production.serializers.ProductionStatusHistorySerializer`. */
export interface StatusHistoryEntry {
  id: number;
  employee: UserRef;
  department: DepartmentCode;
  previous_status: ProductionStatus;
  new_status: ProductionStatus;
  note: string;
  created_at: string;
}

/** `apps.production.serializers.OrderNoteSerializer`. */
export interface OrderNote {
  id: string;
  author: UserRef;
  department: NoteDepartment;
  body: string;
  created_at: string;
}

export interface NoteCreateInput {
  department: NoteDepartment;
  body: string;
}

export interface AssignInput {
  department: DepartmentCode;
  employee_id: string;
}

export interface OrderUpdateInput {
  order_number?: string;
  original_image?: UploadFile;
}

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

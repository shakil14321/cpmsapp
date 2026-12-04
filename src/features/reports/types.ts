import type { OverallStatus } from '@/lib/api/types';

/** `GET /reports/dashboard/` — DashboardView response. */
export interface DashboardReport {
  orders_total: number;
  orders_by_status: Partial<Record<OverallStatus, number>>;
  orders_completed_today: number;
  active_employees: number;
  /** RBAC role code → active holders. */
  employees_by_role: Record<string, number>;
  /** Department code → active members. */
  employees_by_department: Record<string, number>;
  targets_total: number;
  completion_credits_total: number;
  recent_orders: RecentOrder[];
}

/** Trimmed shape of `OrderSerializer` as embedded in the dashboard report. */
export interface RecentOrder {
  id: string;
  order_number: string;
  overall_status: OverallStatus;
  cutting_man: { full_name: string } | null;
  operator: { full_name: string } | null;
}

/** `GET /reports/production/` — ProductionReportView response. */
export interface ProductionReport {
  total_orders: number;
  cutting: Record<string, number>;
  operator: Record<string, number>;
  completed_orders: number;
  completion_rate_percent: number;
}

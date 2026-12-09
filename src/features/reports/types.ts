import type {
  OverallStatus,
  PeriodType,
  ProductionStatus,
  UserRef,
} from '@/lib/api/types';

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
  cutting: Partial<Record<ProductionStatus, number>>;
  operator: Partial<Record<ProductionStatus, number>>;
  completed_orders: number;
  completion_rate_percent: number;
}

/** `GET /reports/employees/` */
export interface EmployeePerformanceRow {
  employee: {
    id: string;
    full_name: string;
    employee_code: string;
    role: string | null;
    roles: string[];
    is_active: boolean;
  };
  cutting_assigned: number;
  operator_assigned: number;
  completion_credits: number;
}

/** `GET /reports/targets/` */
export interface TargetAchievementRow {
  target_id: string;
  employee: Pick<UserRef, 'id' | 'full_name' | 'employee_code'>;
  department: string;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
  target_count: number;
  achieved: number;
  achievement_percent: number;
}

/** Report endpoints use limit/offset paging (max limit 500), not page numbers. */
export interface ReportWindow {
  limit?: number;
  offset?: number;
}

/**
 * Optional inclusive window (`YYYY-MM-DD`) on the order's creation date.
 *
 * Accepted by `GET /reports/dashboard/` and `GET /reports/production/`; omitting
 * both bounds keeps the full-snapshot behaviour. `orders_completed_today` is
 * always measured against the current day, never the window.
 */
export interface ReportDateWindow {
  start_date?: string;
  end_date?: string;
}

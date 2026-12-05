/**
 * Mirrors `apps.targets.serializers.EmployeeTargetSerializer`.
 *
 * `achieved_count` is the number of completion credits the backend attributed
 * to the target — computed server-side, never by the client.
 */
import type { DepartmentCode, PeriodType, UserRef } from '@/lib/api/types';

export interface EmployeeTarget {
  id: string;
  employee: UserRef;
  department: DepartmentCode;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
  target_count: number;
  created_by: UserRef | null;
  created_at: string;
  achieved_count: number;
}

/** `EmployeeTargetWriteSerializer` — what create and partial update accept. */
export interface TargetInput {
  employee: string;
  department: DepartmentCode;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
  target_count: number;
}

/** Query parameters accepted by `GET /targets/` (filter + ordering fields). */
export interface TargetListParams {
  page?: number;
  page_size?: number;
  ordering?: string;
  employee?: string;
  department?: DepartmentCode;
  period_type?: PeriodType;
}

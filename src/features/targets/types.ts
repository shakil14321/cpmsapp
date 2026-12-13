/**
 * Mirrors the target-system serializers on the backend.
 *
 * `achieved_count` is the number of non-reversed completion credits the backend
 * attributed to the period. `base_target`/`adjusted_target`/`working_days` are
 * populated for generated weekly periods; the client only renders them.
 */
import type { DepartmentCode, PeriodType, UserRef } from '@/lib/api/types';

export interface EmployeeTarget {
  id: string;
  employee: UserRef;
  configuration: string | null;
  is_managed: boolean;
  department: DepartmentCode;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
  target_count: number;
  base_target: number | null;
  adjusted_target: number | null;
  working_days: number | null;
  excluded_dates: string[];
  created_by: UserRef | null;
  created_at: string;
  achieved_count: number;
  overachievement: number;
}

/** `EmployeeTargetWriteSerializer` — legacy manual periods only. */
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
  configuration?: string;
}

export type HolidayType = 'GOVERNMENT' | 'FACTORY';

export interface Holiday {
  id: string;
  date: string;
  name: string;
  holiday_type: HolidayType;
  description: string;
  is_cancelled: boolean;
  created_at: string;
  updated_at: string;
}

export interface HolidayListParams {
  page?: number;
  page_size?: number;
  year?: number;
  start_date?: string;
  end_date?: string;
  holiday_type?: HolidayType;
  is_cancelled?: boolean;
}

export interface TargetSettings {
  weekly_off_day: number;
  weekly_off_day_name: string;
}

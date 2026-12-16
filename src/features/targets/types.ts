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

export type TargetStatus = 'ACTIVE' | 'PAUSED' | 'INACTIVE';

/**
 * A recurring target configuration — the only object that creates periods.
 *
 * The backend decides the effective dates (`daily_periods_from`,
 * `weekly_periods_from`); the client never sends them.
 *
 * `daily_started`/`weekly_started` say whether the first boundary of that type
 * has arrived, `active_*_target` is the value the running period uses today and
 * `pending_*_target` is the value of a change that has not started yet. An
 * initial start date is never a pending update.
 */
export interface TargetConfiguration {
  id: string;
  employee: UserRef;
  department: DepartmentCode;
  status: TargetStatus;
  daily_target: number;
  weekly_target: number;
  daily_periods_from: string;
  weekly_periods_from: string;
  daily_started: boolean;
  weekly_started: boolean;
  active_daily_target: number | null;
  active_weekly_target: number | null;
  pending_daily_target: number | null;
  pending_weekly_target: number | null;
  next_daily_effective: string | null;
  next_weekly_effective: string | null;
  notes: string;
  created_by: UserRef | null;
  updated_by: UserRef | null;
  created_at: string;
  updated_at: string;
}

/** Query parameters accepted by `GET /target-configurations/`. */
export interface TargetConfigurationListParams {
  page?: number;
  page_size?: number;
  ordering?: string;
  employee?: string;
  department?: DepartmentCode;
  status?: TargetStatus;
}

/**
 * Input for `PATCH /target-configurations/{id}/`.
 *
 * A change is effective-dated by the backend: a new daily value starts
 * tomorrow, a new weekly value next Monday. The current period is not rewritten.
 */
export interface TargetConfigurationUpdateInput {
  daily_target?: number;
  weekly_target?: number;
  notes?: string;
}

/** Input for `POST /target-configurations/`. */
export interface TargetConfigurationInput {
  employee: string;
  department: DepartmentCode;
  daily_target: number;
  weekly_target: number;
  notes?: string;
}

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

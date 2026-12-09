import { useQuery } from '@tanstack/react-query';

import { reportsApi } from './api';
import type {
  EmployeeReportParams,
  ReportDateWindow,
  TargetReportParams,
} from './types';

/**
 * The selected date window is part of the query key, so changing the dashboard
 * filter refetches instead of reusing the previous snapshot. `placeholderData`
 * keeps the current figures on screen while the new window loads.
 */
export function useDashboardReport(window: ReportDateWindow = {}) {
  return useQuery({
    queryKey: ['reports', 'dashboard', window.start_date ?? null, window.end_date ?? null],
    queryFn: () => reportsApi.dashboard(window),
    placeholderData: (previous) => previous,
  });
}

export function useProductionReport(window: ReportDateWindow = {}) {
  return useQuery({
    queryKey: ['reports', 'production', window.start_date ?? null, window.end_date ?? null],
    queryFn: () => reportsApi.production(window),
    placeholderData: (previous) => previous,
  });
}

export function useEmployeePerformanceReport(params: EmployeeReportParams) {
  return useQuery({
    queryKey: ['reports', 'employees', params],
    queryFn: () => reportsApi.employees(params),
    placeholderData: (previous) => previous,
  });
}

/**
 * Targets follow the dashboard filters: the employee pick and the date window
 * are part of the query key, so changing either refetches.
 */
export function useTargetsReport(params: TargetReportParams) {
  return useQuery({
    queryKey: ['reports', 'targets', params],
    queryFn: () => reportsApi.targets(params),
    placeholderData: (previous) => previous,
  });
}

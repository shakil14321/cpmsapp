import { useQuery } from '@tanstack/react-query';

import { reportsApi } from './api';
import type { ReportWindow } from './types';

export function useDashboardReport(enabled = true) {
  return useQuery({
    queryKey: ['reports', 'dashboard'],
    queryFn: reportsApi.dashboard,
    enabled,
  });
}

export function useProductionReport(enabled = true) {
  return useQuery({
    queryKey: ['reports', 'production'],
    queryFn: reportsApi.production,
    enabled,
  });
}

export function useEmployeePerformanceReport(params: ReportWindow) {
  return useQuery({
    queryKey: ['reports', 'employees', params],
    queryFn: () => reportsApi.employees(params),
    placeholderData: (previous) => previous,
  });
}

export function useTargetsReport(params: ReportWindow) {
  return useQuery({
    queryKey: ['reports', 'targets', params],
    queryFn: () => reportsApi.targets(params),
    placeholderData: (previous) => previous,
  });
}

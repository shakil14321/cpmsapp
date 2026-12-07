import { get, pruneParams } from '@/lib/api/client';

import type {
  DashboardReport,
  EmployeePerformanceRow,
  ProductionReport,
  ReportWindow,
  TargetAchievementRow,
} from './types';

/**
 * Every endpoint requires `reports.view_reports`. Aggregates are computed
 * server-side; the client only renders them.
 */
export const reportsApi = {
  dashboard: () => get<DashboardReport>('/reports/dashboard/'),
  production: () => get<ProductionReport>('/reports/production/'),
  employees: (params: ReportWindow = {}) =>
    get<EmployeePerformanceRow[]>('/reports/employees/', pruneParams({ ...params })),
  targets: (params: ReportWindow = {}) =>
    get<TargetAchievementRow[]>('/reports/targets/', pruneParams({ ...params })),
};

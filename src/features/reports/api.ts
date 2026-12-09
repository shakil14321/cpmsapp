import { get, pruneParams } from '@/lib/api/client';

import type {
  DashboardReport,
  EmployeePerformanceRow,
  EmployeeReportParams,
  ProductionReport,
  ReportDateWindow,
  TargetAchievementRow,
  TargetReportParams,
} from './types';

/**
 * Every endpoint requires `reports.view_reports`. Aggregates are computed
 * server-side; the client only renders them.
 */
export const reportsApi = {
  dashboard: (window: ReportDateWindow = {}) =>
    get<DashboardReport>('/reports/dashboard/', pruneParams({ ...window })),
  production: (window: ReportDateWindow = {}) =>
    get<ProductionReport>('/reports/production/', pruneParams({ ...window })),
  employees: (params: EmployeeReportParams = {}) =>
    get<EmployeePerformanceRow[]>('/reports/employees/', pruneParams({ ...params })),
  targets: (params: TargetReportParams = {}) =>
    get<TargetAchievementRow[]>('/reports/targets/', pruneParams({ ...params })),
};

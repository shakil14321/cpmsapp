import { get } from '@/lib/api/client';

import type { DashboardReport, ProductionReport } from './types';

/** Both endpoints require `reports.view_reports`. */
export const reportsApi = {
  dashboard: () => get<DashboardReport>('/reports/dashboard/'),
  production: () => get<ProductionReport>('/reports/production/'),
};

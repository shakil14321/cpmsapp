import { useQuery } from '@tanstack/react-query';

import { reportsApi } from './api';

export function useDashboardReport() {
  return useQuery({
    queryKey: ['reports', 'dashboard'],
    queryFn: reportsApi.dashboard,
    enabled: true,
  });
}

export function useProductionReport() {
  return useQuery({
    queryKey: ['reports', 'production'],
    queryFn: reportsApi.production,
    enabled: true,
  });
}

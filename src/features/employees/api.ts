import { get, post, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { Employee, EmployeeDeactivationResult } from './types';

export interface EmployeeListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
}

/**
 * Employee endpoints.
 *
 * Accounts are deactivated, never deleted, so production history stays intact.
 * Every endpoint is gated server-side by its own permission: reading needs
 * `employees.view_employee`, deactivation `employees.deactivate_employee`.
 */
export const employeesApi = {
  list: (params: EmployeeListParams = {}) =>
    get<Paginated<Employee>>('/employees/', pruneParams({ ...params })),

  get: (id: string) => get<Employee>(`/employees/${id}/`),

  /** Soft deactivation; active roles are revoked server-side. */
  deactivate: (id: string) =>
    post<EmployeeDeactivationResult>(`/employees/${id}/deactivate/`),

  /** Reactivation never restores previously held roles — by design. */
  reactivate: (id: string) => post<Employee>(`/employees/${id}/reactivate/`),
};

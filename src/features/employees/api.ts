import { get, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { Employee } from './types';

export interface EmployeeListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
}

/**
 * Employee endpoints.
 *
 * Only the list is needed by the mobile app so far: the order creation form
 * resolves its assignee options from it. `list` requires
 * `employees.view_employee` server-side.
 */
export const employeesApi = {
  list: (params: EmployeeListParams = {}) =>
    get<Paginated<Employee>>('/employees/', pruneParams({ ...params })),
};

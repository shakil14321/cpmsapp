import { useQuery } from '@tanstack/react-query';

import type { DepartmentCode } from '@/lib/api/types';

import { employeesApi } from './api';
import type { Employee } from './types';

/**
 * Employees eligible for a department assignment.
 *
 * Assignment validation lives in the backend (`resolve_assignee`): the employee
 * must be active and hold an active membership in the department. The UI mirrors
 * that filter so invalid choices are not offered, but the backend stays the
 * authority.
 *
 * `enabled` lets the caller skip the request when the account lacks
 * `employees.view_employee` — creating an order does not imply being allowed to
 * list employees.
 */
export function useAssigneeOptions(
  department: DepartmentCode,
  enabled = true,
) {
  return useQuery({
    queryKey: ['employees', 'assignable', department],
    queryFn: () => employeesApi.list({ page_size: 200, ordering: 'employee_code' }),
    enabled,
    select: (data): Employee[] =>
      data.results.filter(
        (employee) =>
          employee.is_active && employee.departments.includes(department),
      ),
  });
}

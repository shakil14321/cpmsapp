import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import type { DepartmentCode } from '@/lib/api/types';

import { employeesApi, type EmployeeListParams } from './api';
import type {
  Employee,
  EmployeeCreateInput,
  EmployeeUpdateInput,
} from './types';

export const employeeKeys = {
  all: ['employees'] as const,
  list: (params: EmployeeListParams) => ['employees', 'list', params] as const,
  detail: (id: string) => ['employees', 'detail', id] as const,
};

/** Employee directory page. Visibility is decided by the backend scope. */
export function useEmployees(params: EmployeeListParams) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: () => employeesApi.list(params),
    // Keep the previous page visible while the next one loads (no flash).
    placeholderData: (previous) => previous,
  });
}

export function useEmployee(id: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.detail(id ?? ''),
    queryFn: () => employeesApi.get(id as string),
    enabled: Boolean(id),
  });
}

/** `POST /employees/` — needs `employees.create_employee`. */
export function useCreateEmployee() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EmployeeCreateInput) => employeesApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['audit'] });
    },
  });
}

/**
 * `PATCH /employees/{id}/` — needs `employees.edit_employee`.
 *
 * Role changes additionally require `users.manage_users` at scope ALL, which
 * the backend enforces independently of the edit permission.
 */
export function useUpdateEmployee(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: EmployeeUpdateInput) => employeesApi.update(id, input),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(id), employee);
      void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['rbac'] });
    },
  });
}

/**
 * Deactivate or reactivate one account.
 *
 * Reactivation deliberately does not restore the roles the deactivation
 * revoked, so RBAC caches are invalidated alongside the employee caches.
 */
export function useSetEmployeeActive(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (activate: boolean) =>
      activate ? employeesApi.reactivate(id) : employeesApi.deactivate(id),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(id), employee);
      void queryClient.invalidateQueries({ queryKey: employeeKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['rbac'] });
    },
  });
}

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

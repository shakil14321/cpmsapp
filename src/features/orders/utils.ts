/**
 * Order helpers shared by the list, detail and My Work screens.
 *
 * These only read values the backend already computed — nothing here decides
 * authorization. The backend re-checks every status update and answers 403.
 */
import type { DepartmentCode, ProductionStatus } from '@/lib/api/types';

import type { Order } from './types';

/**
 * Which departments of this order belong to `userId`?
 *
 * Derived from the current assignee pointers, exactly like the web My Work
 * page: the backend only accepts a transition from the assigned employee
 * (scope ASSIGNED) or from an account with scope ALL.
 */
export function myDepartments(
  order: Order,
  userId: string | null | undefined,
): DepartmentCode[] {
  if (!userId) return [];
  const departments: DepartmentCode[] = [];
  if (order.cutting_man?.id === userId) departments.push('CUTTING');
  if (order.operator?.id === userId) departments.push('OPERATOR');
  return departments;
}

/** Status of one department on an order. */
export function departmentStatus(
  order: Order,
  department: DepartmentCode,
): ProductionStatus {
  return department === 'CUTTING' ? order.cutting_status : order.operator_status;
}

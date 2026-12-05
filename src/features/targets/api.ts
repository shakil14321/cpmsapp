import { get, patch, post, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { EmployeeTarget, TargetInput, TargetListParams } from './types';

/**
 * Employee targets.
 *
 * Reading needs `targets.view_targets`; creating and editing need
 * `targets.manage_targets`. The backend exposes no DELETE — targets are the
 * record completion credits point at, so they are never removed.
 */
export const targetsApi = {
  list: (params: TargetListParams = {}) =>
    get<Paginated<EmployeeTarget>>('/targets/', pruneParams({ ...params })),

  get: (id: string) => get<EmployeeTarget>(`/targets/${id}/`),

  create: (input: TargetInput) => post<EmployeeTarget>('/targets/', input),

  update: (id: string, input: Partial<TargetInput>) =>
    patch<EmployeeTarget>(`/targets/${id}/`, input),
};

import { get, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { EmployeeTarget, TargetListParams } from './types';

/**
 * Employee targets.
 *
 * The backend exposes list and retrieve only for reading (`targets.view_targets`)
 * and has no DELETE, so there is no delete call here. Creating or editing a
 * target needs `targets.manage_targets`, which this client does not perform.
 */
export const targetsApi = {
  list: (params: TargetListParams = {}) =>
    get<Paginated<EmployeeTarget>>('/targets/', pruneParams({ ...params })),

  get: (id: string) => get<EmployeeTarget>(`/targets/${id}/`),
};

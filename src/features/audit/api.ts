import { get, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { AuditLog, AuditListParams } from './types';

/** Read-only audit log API, mounted under `/api/v1/audit-logs/`.
 *  Needs `audit_logs.view_logs` permission.
 */
export const auditApi = {
  list: (params: AuditListParams = {}) =>
    get<Paginated<AuditLog>>('/api/v1/audit-logs/', pruneParams({ ...params })),

  get: (id: string) => get<AuditLog>(`/api/v1/audit-logs/${id}/`),
};

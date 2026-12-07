import { get, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type { AuditListParams, AuditLog } from './types';

/**
 * Read-only audit log API, mounted under `/audit-logs/` relative to the
 * configured `/api/v1` base. Needs `audit_logs.view_logs`.
 */
export const auditApi = {
  list: (params: AuditListParams = {}) =>
    get<Paginated<AuditLog>>('/audit-logs/', pruneParams({ ...params })),

  get: (id: number) => get<AuditLog>(`/audit-logs/${id}/`),
};

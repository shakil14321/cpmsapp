import { useQuery } from '@tanstack/react-query';

import { auditApi } from './api';
import type { AuditListParams } from './types';

export const auditKeys = {
  all: ['audit'] as const,
  list: (params: AuditListParams) => ['audit', 'list', params] as const,
  detail: (id: number) => ['audit', 'detail', id] as const,
};

/** Audit log list, filterable server-side by action, target type and actor. */
export function useAuditLogs(params: AuditListParams) {
  return useQuery({
    queryKey: auditKeys.list(params),
    queryFn: () => auditApi.list(params),
    placeholderData: (previous) => previous,
  });
}

/** One audit event; the trail is read-only. */
export function useAuditLog(id: number | undefined) {
  return useQuery({
    queryKey: auditKeys.detail(id ?? 0),
    queryFn: () => auditApi.get(id as number),
    enabled: id !== undefined && Number.isFinite(id),
  });
}

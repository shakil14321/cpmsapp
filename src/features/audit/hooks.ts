import { useQuery } from '@tanstack/react-query';

import { auditApi } from './api';
import type { AuditListParams } from './types';

export const auditKeys = {
  all: ['audit'] as const,
  list: (params: AuditListParams) => ['audit', 'list', params] as const,
};

/** Audit log list, filterable server-side by action, target type, actor, request ID. */
export function useAuditLogs(params: AuditListParams) {
  return useQuery({
    queryKey: auditKeys.list(params),
    queryFn: () => auditApi.list(params),
    placeholderData: (previous) => previous,
  });
}

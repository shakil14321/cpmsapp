import type { Paginated } from '@/lib/api/types';

/** Mirrors `apps.audit.serializers.AuditLogSerializer`. */
export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_label: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  before: unknown | null;
  after: unknown | null;
  metadata: unknown | null;
  request_id: string | null;
  created_at: string;
}

/** Query parameters for `GET /api/v1/audit-logs/`. */
export interface AuditListParams {
  page?: number;
  page_size?: number;
  ordering?: string;
  action?: string;
  target_type?: string;
  actor?: string;
  request_id?: string;
}

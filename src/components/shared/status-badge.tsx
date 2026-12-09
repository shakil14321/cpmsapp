import { Badge } from '@/components/ui/badge';
import { OVERALL_STATUS_META, PRODUCTION_STATUS_META } from '@/constants/status';
import { humanize } from '@/lib/utils/format';
import type { OverallStatus, ProductionStatus } from '@/lib/api/types';

const OVERALL_TONE = {
  PENDING: 'pending',
  IN_PROGRESS: 'progress',
  COMPLETED: 'success',
} as const;

const PRODUCTION_TONE = {
  PENDING: 'pending',
  COMPLETED: 'success',
} as const;

/** Pill for an order's overall status (PENDING / IN_PROGRESS / COMPLETED). */
export function OverallStatusBadge({ status }: { status: OverallStatus }) {
  const meta = OVERALL_STATUS_META[status];
  return (
    <Badge
      label={meta?.label ?? humanize(String(status))}
      tone={OVERALL_TONE[status] ?? 'neutral'}
    />
  );
}

/** Pill for a department production status (PENDING / COMPLETED). */
export function ProductionStatusBadge({
  status,
}: {
  status: ProductionStatus;
}) {
  const meta = PRODUCTION_STATUS_META[status];
  return (
    <Badge
      label={meta?.label ?? humanize(String(status))}
      tone={PRODUCTION_TONE[status] ?? 'neutral'}
    />
  );
}

/** Pill for an account's active / inactive state. */
export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge label={active ? 'Active' : 'Inactive'} tone={active ? 'success' : 'neutral'} />;
}

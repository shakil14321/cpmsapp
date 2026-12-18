import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/badge';
import { enumLabel } from '@/i18n/labels';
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
  // Subscribe to language changes so the label re-renders immediately.
  useTranslation();
  return (
    <Badge
      label={enumLabel('overall', status)}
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
  useTranslation();
  return (
    <Badge
      label={enumLabel('production', status)}
      tone={PRODUCTION_TONE[status] ?? 'neutral'}
    />
  );
}

/** Pill for an account's active / inactive state. */
export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useTranslation();
  return (
    <Badge
      label={active ? t('common:labels.active') : t('common:labels.inactive')}
      tone={active ? 'success' : 'neutral'}
    />
  );
}

/** Pill for an arbitrary known enum value (e.g. invitation status). */
export function EnumBadge({
  group,
  value,
}: {
  group: 'invitation' | 'target' | 'period' | 'department' | 'holidayType';
  value: string;
}) {
  useTranslation();
  const fallback = humanize(String(value));
  return (
    <Badge
      label={enumLabel(group, String(value), fallback)}
      tone={value === 'ACCEPTED' || value === 'ACTIVE' || value === 'COMPLETED' ? 'success' : 'neutral'}
    />
  );
}

/**
 * Order status colours and labels — shared by the dashboard, order list and
 * status badges. Mirrors `common.enums` on the backend.
 */
import type { OverallStatus, ProductionStatus } from '@/lib/api/types';

export const OVERALL_STATUS_META: Record<
  OverallStatus,
  { label: string; color: string; tint: string }
> = {
  PENDING: { label: 'Pending', color: '#D97706', tint: 'rgba(217, 119, 6, 0.14)' },
  IN_PROGRESS: { label: 'In progress', color: '#3C87F7', tint: 'rgba(60, 135, 247, 0.14)' },
  COMPLETED: { label: 'Completed', color: '#16A34A', tint: 'rgba(22, 163, 74, 0.14)' },
};

export const PRODUCTION_STATUS_META: Record<
  ProductionStatus,
  { label: string; color: string; tint: string }
> = {
  PENDING: { label: 'Pending', color: '#D97706', tint: 'rgba(217, 119, 6, 0.14)' },
  COMPLETED: { label: 'Completed', color: '#16A34A', tint: 'rgba(22, 163, 74, 0.14)' },
};

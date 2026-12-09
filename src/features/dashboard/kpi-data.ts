/**
 * Pure data mapping for the dashboard KPI cards.
 *
 * Every figure is read from an existing report response — no client-side
 * aggregation over paginated order lists and no invented progress. A ring
 * share is only produced when a meaningful denominator exists (all orders, or
 * the cutting/sweeping task total); count-only KPIs keep a neutral ring.
 *
 * Sweeping: the production report exposes `cutting` and `operator` buckets
 * today and has no sweeping bucket, so sweeping is accepted optionally rather
 * than being relabelled from another workflow. Until the API returns it, the
 * sweeping cards render an explicit unavailable state.
 */
import type { DashboardReport, ProductionReport } from '@/features/reports/types';
import type { ProductionStatus } from '@/lib/api/types';
import { formatNumber } from '@/lib/utils/format';

/** Semantic accent for a KPI card; resolved to theme tokens by the card. */
export type KpiTone = 'navy' | 'amber' | 'green' | 'pink' | 'lime';

/** `loading` and `unavailable` render a placeholder instead of a figure. */
export type KpiState = 'ready' | 'loading' | 'unavailable';

export type ProductionState = 'ready' | 'loading' | 'error';

/**
 * `ProductionReport` has no sweeping bucket yet. Accepting it optionally lets
 * the sweeping cards become live the moment the backend adds it, without
 * inventing data in the meantime.
 */
export type ProductionReportWithSweeping = ProductionReport & {
  sweeping?: Partial<Record<ProductionStatus, number>>;
};

export interface KpiItem {
  /** Stable identifier, also used as the card testID. */
  key: string;
  label: string;
  /** Main figure; `—` while loading or unavailable. */
  value: string;
  /** Small supporting label under the ring. */
  caption?: string;
  /** 0–1 share; omitted for count-only KPIs (neutral ring). */
  progress?: number;
  tone: KpiTone;
  state: KpiState;
}

export interface KpiGroup {
  key: 'primary' | 'production' | 'performance';
  title: string;
  subtitle: string;
  footnote?: string;
  items: KpiItem[];
}

export const KPI_PLACEHOLDER = '—';

/** Clamp-safe share; `undefined` when there is no meaningful denominator. */
export function share(part: number, total: number): number | undefined {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) {
    return undefined;
  }
  return Math.min(1, Math.max(0, part / total));
}

/** `0.246` → `"25"` (percent value without the sign). */
export function percentValue(ratio: number): number {
  return Math.round(ratio * 100);
}

function count(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function figure(state: KpiState, value: number): string {
  return state === 'ready' ? formatNumber(value) : KPI_PLACEHOLDER;
}

export function buildKpiGroups({
  dashboard,
  production,
  productionState,
}: {
  dashboard: DashboardReport;
  production?: ProductionReportWithSweeping;
  productionState: ProductionState;
}): KpiGroup[] {
  const totalOrders = count(dashboard.orders_total);
  const pendingOrders = count(dashboard.orders_by_status.PENDING);
  const completedOrders = count(dashboard.orders_by_status.COMPLETED);

  const pendingShare = share(pendingOrders, totalOrders);
  const completedShare = share(completedOrders, totalOrders);

  const productionReady = productionState === 'ready' && production !== undefined;
  const cuttingState: KpiState = productionReady
    ? 'ready'
    : productionState === 'loading'
      ? 'loading'
      : 'unavailable';
  const productionFallback =
    productionState === 'loading' ? 'Loading production report…' : 'Production report unavailable';

  const cuttingPending = count(production?.cutting.PENDING);
  const cuttingCompleted = count(production?.cutting.COMPLETED);
  const cuttingShare = share(cuttingCompleted, cuttingPending + cuttingCompleted);

  const sweeping = productionReady ? production?.sweeping : undefined;
  const sweepingAvailable = sweeping !== undefined;
  const sweepingPending = count(sweeping?.PENDING);
  const sweepingCompleted = count(sweeping?.COMPLETED);
  const sweepingShare = share(sweepingCompleted, sweepingPending + sweepingCompleted);

  const sweepingState: KpiState =
    sweepingAvailable
      ? 'ready'
      : productionState === 'loading'
        ? 'loading'
        : 'unavailable';

  const completionRate =
    production !== undefined && Number.isFinite(production.completion_rate_percent)
      ? production.completion_rate_percent
      : undefined;

  return [
    {
      key: 'primary',
      title: 'Primary KPIs',
      subtitle: 'Orders created in the selected date range.',
      items: [
        {
          key: 'total-orders',
          label: 'Total orders',
          value: figure('ready', totalOrders),
          caption: 'Orders created in this range',
          tone: 'navy',
          state: 'ready',
        },
        {
          key: 'pending-orders',
          label: 'Pending orders',
          value: figure('ready', pendingOrders),
          caption:
            pendingShare === undefined
              ? 'No orders in this range'
              : `${percentValue(pendingShare)}% of orders in range`,
          progress: pendingShare,
          tone: 'amber',
          state: 'ready',
        },
        {
          key: 'completed-orders',
          label: 'Completed orders',
          value: figure('ready', completedOrders),
          caption:
            completedShare === undefined
              ? 'No orders in this range'
              : `${percentValue(completedShare)}% of orders in range`,
          progress: completedShare,
          tone: 'green',
          state: 'ready',
        },
        {
          key: 'production-staff',
          label: 'Production staff',
          value: figure('ready', count(dashboard.active_employees)),
          caption: 'Active production members',
          tone: 'pink',
          state: 'ready',
        },
      ],
    },
    {
      key: 'production',
      title: 'Production overview',
      subtitle: 'Cutting and sweeping are separate workflows and are never combined.',
      footnote: sweepingAvailable
        ? undefined
        : 'Sweeping is a separate workflow and is not exposed by the production report, so no sweeping figures are shown.',
      items: [
        {
          key: 'cutting-pending',
          label: 'Cutting pending',
          value: figure(cuttingState, cuttingPending),
          caption: cuttingState === 'ready' ? 'Awaiting cutting' : productionFallback,
          tone: 'navy',
          state: cuttingState,
        },
        {
          key: 'cutting-completed',
          label: 'Cutting completed',
          value: figure(cuttingState, cuttingCompleted),
          caption:
            cuttingState === 'ready'
              ? cuttingShare === undefined
                ? 'No cutting tasks recorded'
                : `${percentValue(cuttingShare)}% of cutting tasks`
              : productionFallback,
          progress: cuttingState === 'ready' ? cuttingShare : undefined,
          tone: 'lime',
          state: cuttingState,
        },
        {
          key: 'sweeping-pending',
          label: 'Sweeping pending',
          value: figure(sweepingState, sweepingPending),
          caption:
            sweepingState === 'ready'
              ? 'Awaiting sweeping'
              : sweepingState === 'unavailable'
                ? 'Not exposed by the reports API'
                : productionFallback,
          tone: 'pink',
          state: sweepingState,
        },
        {
          key: 'sweeping-completed',
          label: 'Sweeping completed',
          value: figure(sweepingState, sweepingCompleted),
          caption:
            sweepingState === 'ready'
              ? sweepingShare === undefined
                ? 'No sweeping tasks recorded'
                : `${percentValue(sweepingShare)}% of sweeping tasks`
              : sweepingState === 'unavailable'
                ? 'Not exposed by the reports API'
                : productionFallback,
          progress: sweepingState === 'ready' ? sweepingShare : undefined,
          tone: 'pink',
          state: sweepingState,
        },
      ],
    },
    {
      key: 'performance',
      title: 'Performance',
      subtitle: 'Today’s completions and the completion rate in range.',
      items: [
        {
          key: 'completed-today',
          label: 'Completed today',
          value: figure('ready', count(dashboard.orders_completed_today)),
          caption: 'Finished across all departments today',
          tone: 'green',
          state: 'ready',
        },
        {
          key: 'completion-rate',
          label: 'Completion rate',
          value:
            completionRate === undefined
              ? KPI_PLACEHOLDER
              : `${Math.round(completionRate)}%`,
          caption:
            completionRate === undefined
              ? productionFallback
              : 'Share of orders in range fully completed',
          progress:
            completionRate === undefined ? undefined : share(completionRate, 100),
          tone: 'lime',
          state:
            completionRate === undefined
              ? productionState === 'loading'
                ? 'loading'
                : 'unavailable'
              : 'ready',
        },
      ],
    },
  ];
}

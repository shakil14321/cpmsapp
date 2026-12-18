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
import i18n from '@/i18n';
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
    productionState === 'loading'
      ? i18n.t('dashboard:kpi.loadingProduction')
      : i18n.t('dashboard:kpi.productionUnavailable');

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
      title: i18n.t('dashboard:kpi.groups.primary'),
      subtitle: '',
      items: [
        {
          key: 'total-orders',
          label: i18n.t('dashboard:kpi.labels.totalOrders'),
          value: figure('ready', totalOrders),
          tone: 'navy',
          state: 'ready',
        },
        {
          key: 'pending-orders',
          label: i18n.t('dashboard:kpi.labels.pendingOrders'),
          value: figure('ready', pendingOrders),
          progress: pendingShare,
          tone: 'amber',
          state: 'ready',
        },
        {
          key: 'completed-orders',
          label: i18n.t('dashboard:kpi.labels.completedOrders'),
          value: figure('ready', completedOrders),
          progress: completedShare,
          tone: 'green',
          state: 'ready',
        },
        {
          key: 'production-staff',
          label: i18n.t('dashboard:kpi.labels.productionStaff'),
          value: figure('ready', count(dashboard.active_employees)),
          tone: 'pink',
          state: 'ready',
        },
      ],
    },
    {
      key: 'production',
      title: i18n.t('dashboard:kpi.groups.production'),
      subtitle: '',
      footnote: undefined,
      items: [
        {
          key: 'cutting-pending',
          label: i18n.t('dashboard:kpi.labels.cuttingPending'),
          value: figure(cuttingState, cuttingPending),
          tone: 'navy',
          state: cuttingState,
        },
        {
          key: 'cutting-completed',
          label: i18n.t('dashboard:kpi.labels.cuttingCompleted'),
          value: figure(cuttingState, cuttingCompleted),
          progress: cuttingState === 'ready' ? cuttingShare : undefined,
          tone: 'lime',
          state: cuttingState,
        },
        {
          key: 'sweeping-pending',
          label: i18n.t('dashboard:kpi.labels.sweepingPending'),
          value: figure(sweepingState, sweepingPending),
          tone: 'pink',
          state: sweepingState,
        },
        {
          key: 'sweeping-completed',
          label: i18n.t('dashboard:kpi.labels.sweepingCompleted'),
          value: figure(sweepingState, sweepingCompleted),
          progress: sweepingState === 'ready' ? sweepingShare : undefined,
          tone: 'pink',
          state: sweepingState,
        },
      ],
    },
    {
      key: 'performance',
      title: i18n.t('dashboard:kpi.groups.performance'),
      subtitle: '',
      items: [
        {
          key: 'completed-today',
          label: i18n.t('dashboard:kpi.labels.completedToday'),
          value: figure('ready', count(dashboard.orders_completed_today)),
          tone: 'green',
          state: 'ready',
        },
        {
          key: 'completion-rate',
          label: i18n.t('dashboard:kpi.labels.completionRate'),
          value:
            completionRate === undefined
              ? KPI_PLACEHOLDER
              : `${Math.round(completionRate)}%`,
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

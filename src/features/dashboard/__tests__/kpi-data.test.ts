import { describe, expect, it } from '@jest/globals';

import type { DashboardReport } from '@/features/reports/types';

import {
  buildKpiGroups,
  percentValue,
  share,
  type KpiItem,
  type ProductionReportWithSweeping,
} from '../kpi-data';

const dashboard: DashboardReport = {
  orders_total: 40,
  orders_by_status: { PENDING: 10, IN_PROGRESS: 6, COMPLETED: 24 },
  orders_completed_today: 3,
  active_employees: 12,
  employees_by_role: {},
  employees_by_department: {},
  targets_total: 4,
  completion_credits_total: 30,
  recent_orders: [],
};

const production: ProductionReportWithSweeping = {
  total_orders: 40,
  cutting: { PENDING: 5, COMPLETED: 15 },
  operator: { PENDING: 2, COMPLETED: 18 },
  completed_orders: 24,
  completion_rate_percent: 60,
};

function allItems(groups: ReturnType<typeof buildKpiGroups>): KpiItem[] {
  return groups.flatMap((group) => group.items);
}

function item(
  groups: ReturnType<typeof buildKpiGroups>,
  key: string,
): KpiItem {
  const found = allItems(groups).find((candidate) => candidate.key === key);
  if (!found) throw new Error(`Missing KPI: ${key}`);
  return found;
}

function build(
  overrides: {
    dashboard?: DashboardReport;
    production?: ProductionReportWithSweeping;
    productionState?: 'ready' | 'loading' | 'error';
  } = {},
) {
  return buildKpiGroups({
    dashboard: overrides.dashboard ?? dashboard,
    // `production: undefined` means "report not loaded", so keep it distinct
    // from "no override supplied".
    production: 'production' in overrides ? overrides.production : production,
    productionState: overrides.productionState ?? 'ready',
  });
}

describe('KPI shares', () => {
  it('computes a share only when the denominator is positive', () => {
    expect(share(10, 40)).toBeCloseTo(0.25);
    expect(share(0, 40)).toBe(0);
    expect(share(5, 0)).toBeUndefined();
    expect(share(1, -4)).toBeUndefined();
    expect(share(Number.NaN, 4)).toBeUndefined();
  });

  it('clamps out-of-range shares', () => {
    expect(share(12, 10)).toBe(1);
  });

  it('rounds to whole percentages', () => {
    expect(percentValue(0.245)).toBe(25);
    expect(percentValue(1)).toBe(100);
  });
});

describe('buildKpiGroups', () => {
  it('produces the ten KPIs in three separate groups', () => {
    const groups = build();

    expect(groups.map((group) => group.key)).toEqual([
      'primary',
      'production',
      'performance',
    ]);
    expect(groups.map((group) => group.items.length)).toEqual([4, 4, 2]);
    expect(allItems(groups)).toHaveLength(10);
    expect(new Set(allItems(groups).map((entry) => entry.key)).size).toBe(10);
  });

  it('shows real order counts and their share of all orders', () => {
    const groups = build();

    expect(item(groups, 'total-orders').value).toBe('40');
    expect(item(groups, 'pending-orders')).toMatchObject({
      value: '10',
      caption: '25% of orders in range',
      progress: 0.25,
    });
    expect(item(groups, 'completed-orders')).toMatchObject({
      value: '24',
      caption: '60% of orders in range',
      progress: 0.6,
    });
  });

  it('keeps count-only KPIs free of any progress share', () => {
    const groups = build();

    for (const key of [
      'total-orders',
      'production-staff',
      'cutting-pending',
      'completed-today',
      'sweeping-pending',
    ]) {
      expect(item(groups, key).progress).toBeUndefined();
    }
    expect(item(groups, 'production-staff').value).toBe('12');
  });

  it('never implies a percentage when there are no orders', () => {
    const groups = build({
      dashboard: {
        ...dashboard,
        orders_total: 0,
        orders_by_status: {},
        orders_completed_today: 0,
      },
    });

    expect(item(groups, 'pending-orders').progress).toBeUndefined();
    expect(item(groups, 'pending-orders').caption).toBe('No orders in this range');
    expect(item(groups, 'completed-orders').progress).toBeUndefined();
    expect(item(groups, 'completed-orders').caption).toBe('No orders in this range');
  });

  it('reports cutting task progress without touching sweeping', () => {
    const groups = build();

    expect(item(groups, 'cutting-pending')).toMatchObject({
      value: '5',
      caption: 'Awaiting cutting',
      state: 'ready',
    });
    expect(item(groups, 'cutting-completed')).toMatchObject({
      value: '15',
      caption: '75% of cutting tasks',
      progress: 0.75,
      state: 'ready',
    });
  });

  it('shows sweeping as unavailable instead of reusing operator counts', () => {
    const groups = build();

    expect(item(groups, 'sweeping-pending')).toMatchObject({
      value: '—',
      state: 'unavailable',
      caption: 'Not exposed by the reports API',
    });
    expect(item(groups, 'sweeping-completed')).toMatchObject({
      value: '—',
      state: 'unavailable',
    });
    expect(item(groups, 'sweeping-completed').progress).toBeUndefined();

    const productionGroup = groups.find((group) => group.key === 'production');
    expect(productionGroup?.footnote).toContain('Sweeping');
  });

  it('uses a sweeping bucket when the report provides one', () => {
    const groups = build({
      production: { ...production, sweeping: { PENDING: 4, COMPLETED: 6 } },
    });

    expect(item(groups, 'sweeping-pending')).toMatchObject({
      value: '4',
      caption: 'Awaiting sweeping',
      state: 'ready',
    });
    expect(item(groups, 'sweeping-completed')).toMatchObject({
      value: '6',
      caption: '60% of sweeping tasks',
      progress: 0.6,
      state: 'ready',
    });

    const productionGroup = groups.find((group) => group.key === 'production');
    expect(productionGroup?.footnote).toBeUndefined();
  });

  it('marks production-dependent KPIs as loading or unavailable', () => {
    const loading = build({ productionState: 'loading', production: undefined });
    expect(item(loading, 'cutting-pending')).toMatchObject({
      value: '—',
      state: 'loading',
    });
    expect(item(loading, 'completion-rate')).toMatchObject({
      value: '—',
      state: 'loading',
    });

    const failed = build({ productionState: 'error', production: undefined });
    expect(item(failed, 'completion-rate')).toMatchObject({
      value: '—',
      state: 'unavailable',
      caption: 'Production report unavailable',
    });
  });

  it('renders the completion rate from the production report', () => {
    const groups = build();

    expect(item(groups, 'completion-rate')).toMatchObject({
      value: '60%',
      progress: 0.6,
      state: 'ready',
      caption: 'Share of orders in range fully completed',
    });
    expect(item(groups, 'completed-today').value).toBe('3');
  });
});

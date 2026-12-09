import { describe, expect, it } from '@jest/globals';
import { render, screen, within } from '@testing-library/react-native';

import type { DashboardReport } from '@/features/reports/types';

import { KpiSection } from '../kpi-section';
import type { ProductionReportWithSweeping } from '../kpi-data';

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

const KPI_KEYS = [
  'total-orders',
  'pending-orders',
  'completed-orders',
  'production-staff',
  'cutting-pending',
  'cutting-completed',
  'sweeping-pending',
  'sweeping-completed',
  'completed-today',
  'completion-rate',
] as const;

describe('KpiSection', () => {
  it('renders all ten KPI cards in three groups', async () => {
    await render(
      <KpiSection dashboard={dashboard} production={production} productionState="ready" />,
    );

    for (const key of KPI_KEYS) {
      expect(screen.getByTestId(`kpi-${key}`)).toBeTruthy();
    }

    expect(screen.getByTestId('kpi-group-primary')).toBeTruthy();
    expect(screen.getByTestId('kpi-group-production')).toBeTruthy();
    expect(screen.getByTestId('kpi-group-performance')).toBeTruthy();
  });

  it('shows API figures inside the circular indicators', async () => {
    await render(
      <KpiSection dashboard={dashboard} production={production} productionState="ready" />,
    );

    // The ring is hidden from the accessibility tree; the card announces the
    // same figure through its combined label, so query the rendered text.
    const hidden = { includeHiddenElements: true } as const;

    expect(
      within(screen.getByTestId('kpi-total-orders')).getByText('40', hidden),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('kpi-pending-orders')).getByText('10', hidden),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('kpi-pending-orders')).getByText('25% of orders in range'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('kpi-cutting-completed')).getByText('15', hidden),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('kpi-completion-rate')).getByText('60%', hidden),
    ).toBeTruthy();

    expect(
      screen.getByLabelText('Pending orders. 10. 25% of orders in range'),
    ).toBeTruthy();
  });

  it('keeps sweeping separate and shows it as unavailable', async () => {
    await render(
      <KpiSection dashboard={dashboard} production={production} productionState="ready" />,
    );

    const pending = screen.getByTestId('kpi-sweeping-pending');
    const completed = screen.getByTestId('kpi-sweeping-completed');

    const hidden = { includeHiddenElements: true } as const;

    expect(within(pending).getByText('—', hidden)).toBeTruthy();
    expect(within(completed).getByText('—', hidden)).toBeTruthy();
    expect(
      within(pending).getByText('Not exposed by the reports API'),
    ).toBeTruthy();
  });
});

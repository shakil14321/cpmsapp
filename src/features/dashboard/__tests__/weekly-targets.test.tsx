import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import type { TargetAchievementRow } from '@/features/reports/types';

import { WeeklyTargets } from '../weekly-targets';

const mockUseTargetsReport = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('@/features/reports/hooks', () => ({
  useTargetsReport: (params: unknown) => mockUseTargetsReport(params),
}));

const ROW: TargetAchievementRow = {
  target_id: 't-1',
  employee: { id: 'emp-1', full_name: 'Cutter One', employee_code: 'CUT-001' },
  department: 'CUTTING',
  period_type: 'WEEKLY',
  start_date: '2026-12-01',
  end_date: '2026-12-07',
  target_count: 10,
  achieved: 3,
  achieved_in_window: 2,
  achievement_percent: 30,
};

function ready(rows: TargetAchievementRow[]) {
  mockUseTargetsReport.mockReturnValue({
    data: rows,
    isPending: false,
    isError: false,
  });
}

describe('WeeklyTargets', () => {
  beforeEach(() => {
    mockUseTargetsReport.mockReset();
    mockPush.mockReset();
  });

  it('asks the report for the picked employee and the date window', async () => {
    ready([ROW]);

    await render(
      <WeeklyTargets
        employeeId="emp-1"
        window={{ start_date: '2026-12-01', end_date: '2026-12-07' }}
      />,
    );

    expect(mockUseTargetsReport).toHaveBeenCalledWith({
      limit: 50,
      employee_id: 'emp-1',
      start_date: '2026-12-01',
      end_date: '2026-12-07',
    });
  });

  it('measures the selected range and shows whole-period progress as total', async () => {
    ready([ROW]);

    await render(
      <WeeklyTargets
        employeeId="emp-1"
        rangeName="Last 7 Days"
        window={{ start_date: '2026-12-01', end_date: '2026-12-07' }}
      />,
    );

    expect(screen.getByText('Cutter One')).toBeTruthy();
    // Earned in the window over the configured target (2 / 10 = 20%).
    expect(screen.getByText(/2 \/ 10 in Last 7 Days \(20%\)/)).toBeTruthy();
    expect(screen.getByText(/Total: 3 \/ 10 \(30%\)/)).toBeTruthy();
    expect(screen.getByText('Last 7 Days')).toBeTruthy();
  });

  it('shows whole-period progress only when no window is selected', async () => {
    ready([ROW]);

    await render(<WeeklyTargets employeeId="emp-1" />);

    expect(screen.getByText(/3 \/ 10 \(30%\)/)).toBeTruthy();
    expect(screen.queryByText(/Total:/)).toBeNull();
  });

  it('opens the target detail when a row is pressed', async () => {
    ready([ROW]);

    await render(<WeeklyTargets employeeId="emp-1" />);
    fireEvent.press(screen.getByText('Cutter One'));

    expect(mockPush).toHaveBeenCalledWith('/targets/t-1');
  });

  it('explains an empty list for the selected employee', async () => {
    ready([]);

    await render(<WeeklyTargets employeeId="emp-1" />);

    expect(
      screen.getByText('No targets for this employee in the selected range.'),
    ).toBeTruthy();
  });
});

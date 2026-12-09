import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import type { EmployeePerformanceRow } from '@/features/reports/types';

import {
  EmployeeFilterBar,
  EmployeePerformanceBody,
  EmployeePerformanceCard,
} from '../employee-performance';

const CUTTER: EmployeePerformanceRow = {
  employee: {
    id: 'emp-1',
    full_name: 'Cutter One',
    employee_code: 'CUT-001',
    role: 'CUTTING_MAN',
    roles: ['CUTTING_MAN'],
    is_active: true,
  },
  cutting_assigned: 12,
  operator_assigned: 0,
  completion_credits: 4,
  assigned_orders: 5,
  completed_orders: 3,
  pending_orders: 2,
};

const OPERATOR: EmployeePerformanceRow = {
  employee: {
    id: 'emp-2',
    full_name: 'Operator One',
    employee_code: 'OPR-001',
    role: 'OPERATOR',
    roles: ['OPERATOR'],
    is_active: true,
  },
  cutting_assigned: 0,
  operator_assigned: 9,
  completion_credits: 2,
  assigned_orders: 0,
  completed_orders: 0,
  pending_orders: 0,
};

const ROWS = [CUTTER, OPERATOR];

describe('EmployeeFilterBar', () => {
  it('shows the selected employee by full name', async () => {
    await render(
      <EmployeeFilterBar rows={ROWS} selectedId="emp-2" onSelect={jest.fn()} />,
    );

    expect(
      screen.getByLabelText('Employee: Operator One'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Cutter One')).toBeNull();
  });

  it('lists every employee full name and reports the chosen one', async () => {
    const onSelect = jest.fn();

    await render(
      <EmployeeFilterBar rows={ROWS} selectedId="emp-1" onSelect={onSelect} />,
    );

    await fireEvent.press(screen.getByTestId('employee-filter-trigger'));

    expect(screen.getByLabelText('Cutter One')).toBeTruthy();
    expect(screen.getByLabelText('Operator One')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Operator One'));

    expect(onSelect).toHaveBeenCalledWith('emp-2');
  });

  it('disables the trigger when no employee is in scope', async () => {
    await render(
      <EmployeeFilterBar rows={[]} selectedId={null} onSelect={jest.fn()} />,
    );

    expect(screen.getByLabelText('Employee: No employees')).toBeTruthy();
    expect(screen.getByText('No employees')).toBeTruthy();
  });
});

describe('EmployeePerformanceCard', () => {
  it('renders the assigned, completed and pending figures for the window', async () => {
    await render(<EmployeePerformanceCard row={CUTTER} />);

    const card = screen.getByTestId('employee-performance-card');

    expect(within(card).getByText('Cutter One')).toBeTruthy();
    expect(within(card).getByText('CUT-001')).toBeTruthy();

    expect(
      within(screen.getByTestId('employee-stat-assigned')).getByText('5'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('employee-stat-completed')).getByText('3'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('employee-stat-pending')).getByText('2'),
    ).toBeTruthy();
  });

  it('shows zeros rather than hiding an employee with no orders in range', async () => {
    await render(<EmployeePerformanceCard row={OPERATOR} />);

    expect(
      within(screen.getByTestId('employee-stat-assigned')).getByText('0'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('employee-stat-pending')).getByText('0'),
    ).toBeTruthy();
  });
});

describe('EmployeePerformanceBody', () => {
  it('falls back to the first employee when nothing is selected', async () => {
    await render(
      <EmployeePerformanceBody
        report={{ data: ROWS, isPending: false, isError: false }}
        employeeId={null}
      />,
    );

    expect(
      within(screen.getByTestId('employee-performance-card')).getByText(
        'Cutter One',
      ),
    ).toBeTruthy();
  });

  it('renders the picked employee, not the first one', async () => {
    await render(
      <EmployeePerformanceBody
        report={{ data: ROWS, isPending: false, isError: false }}
        employeeId="emp-2"
      />,
    );

    expect(
      within(screen.getByTestId('employee-performance-card')).getByText(
        'Operator One',
      ),
    ).toBeTruthy();
  });

  it('reports loading, failure and an empty scope', async () => {
    await render(
      <EmployeePerformanceBody
        report={{ isPending: true, isError: false }}
        employeeId={null}
      />,
    );
    expect(screen.getByTestId('employee-performance-loading')).toBeTruthy();

    await render(
      <EmployeePerformanceBody
        report={{ isPending: false, isError: true }}
        employeeId={null}
      />,
    );
    expect(screen.getByTestId('employee-performance-error')).toBeTruthy();

    await render(
      <EmployeePerformanceBody
        report={{ data: [], isPending: false, isError: false }}
        employeeId={null}
      />,
    );
    expect(screen.getByTestId('employee-performance-empty')).toBeTruthy();
  });
});

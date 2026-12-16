import {
  describeConfigurationSchedule,
  isUpcomingOrPendingConfiguration,
} from '../utils';
import type { TargetConfiguration } from '../types';

/**
 * Finding E regression: a configuration whose daily and weekly boundaries have
 * not started yet has no pending revision (`next_*_effective` are null). It must
 * still be listed, with its start dates, and its start dates must never be
 * described as a pending update.
 */
function configuration(
  overrides: Partial<TargetConfiguration> = {},
): TargetConfiguration {
  return {
    id: 'c-1',
    employee: {
      id: 'e-1',
      full_name: 'Cutter One',
      employee_code: 'CUT-001',
      role: null,
      roles: [],
    },
    department: 'CUTTING',
    status: 'ACTIVE',
    daily_target: 10,
    weekly_target: 50,
    daily_periods_from: '2026-12-16',
    weekly_periods_from: '2026-12-21',
    daily_started: false,
    weekly_started: false,
    active_daily_target: null,
    active_weekly_target: null,
    pending_daily_target: null,
    pending_weekly_target: null,
    next_daily_effective: null,
    next_weekly_effective: null,
    notes: '',
    created_by: null,
    updated_by: null,
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-15T08:00:00Z',
    ...overrides,
  };
}

describe('scheduled target list', () => {
  it('includes a brand-new configuration with no pending revision', () => {
    expect(isUpcomingOrPendingConfiguration(configuration())).toBe(true);
  });

  it('excludes a fully running configuration with nothing pending', () => {
    expect(
      isUpcomingOrPendingConfiguration(
        configuration({
          daily_started: true,
          weekly_started: true,
          active_daily_target: 10,
          active_weekly_target: 50,
        }),
      ),
    ).toBe(false);
  });

  it('includes a running configuration that has a pending change', () => {
    expect(
      isUpcomingOrPendingConfiguration(
        configuration({
          daily_started: true,
          weekly_started: true,
          pending_daily_target: 15,
          next_daily_effective: '2026-12-17',
        }),
      ),
    ).toBe(true);
  });

  it('ignores paused and deactivated configurations', () => {
    expect(
      isUpcomingOrPendingConfiguration(configuration({ status: 'PAUSED' })),
    ).toBe(false);
    expect(
      isUpcomingOrPendingConfiguration(configuration({ status: 'INACTIVE' })),
    ).toBe(false);
  });

  it('describes initial start dates separately from pending updates', () => {
    const schedule = describeConfigurationSchedule(configuration());
    expect(schedule.currentLine).toContain('Not started');
    expect(schedule.initialStartLine).toContain('Daily 10');
    expect(schedule.initialStartLine).toContain('Weekly 50');
    expect(schedule.pendingUpdateLine).toBeNull();
  });

  it('separates the running value from a scheduled change', () => {
    const schedule = describeConfigurationSchedule(
      configuration({
        daily_started: true,
        weekly_started: true,
        active_daily_target: 10,
        active_weekly_target: 50,
        pending_daily_target: 15,
        pending_weekly_target: 60,
        next_daily_effective: '2026-12-17',
        next_weekly_effective: '2026-12-21',
      }),
    );
    expect(schedule.currentLine).toContain('Daily 10');
    expect(schedule.currentLine).toContain('Weekly 50');
    expect(schedule.initialStartLine).toBeNull();
    expect(schedule.pendingUpdateLine).toContain('Daily');
    expect(schedule.pendingUpdateLine).toContain('Weekly');
  });
});

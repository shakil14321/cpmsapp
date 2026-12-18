/** Date helpers for the target form. Periods are calendar-based on the server. */

import i18n from '@/i18n';
import type { PeriodType } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/utils/format';

import type { TargetConfiguration } from './types';

/**
 * True when an active configuration has an unstarted initial boundary
 * (`!daily_started` or `!weekly_started`) OR a pending future revision.
 *
 * Uses only backend-computed flags/dates so newly created configurations are
 * never excluded while awaiting their first daily/weekly period boundary.
 */
export function isUpcomingOrPendingConfiguration(
  configuration: TargetConfiguration,
): boolean {
  if (configuration.status !== 'ACTIVE') return false;
  return (
    !configuration.daily_started ||
    !configuration.weekly_started ||
    configuration.next_daily_effective !== null ||
    configuration.next_weekly_effective !== null
  );
}

export interface ConfigurationScheduleSummary {
  currentLine: string;
  initialStartLine: string | null;
  pendingUpdateLine: string | null;
}

/**
 * Format backend-computed current targets, initial start dates, and pending
 * revisions without mislabelling initial starts as pending updates.
 */
export function describeConfigurationSchedule(
  configuration: TargetConfiguration,
): ConfigurationScheduleSummary {
  const currentParts: string[] = [];
  if (configuration.daily_started && configuration.active_daily_target !== null) {
    currentParts.push(
      i18n.t('targets:schedule.daily', {
        value: formatNumber(configuration.active_daily_target),
      }),
    );
  }
  if (
    configuration.weekly_started &&
    configuration.active_weekly_target !== null
  ) {
    currentParts.push(
      i18n.t('targets:schedule.weekly', {
        value: formatNumber(configuration.active_weekly_target),
      }),
    );
  }

  const initialParts: string[] = [];
  if (!configuration.daily_started) {
    initialParts.push(
      i18n.t('targets:schedule.dailyStarts', {
        value: formatNumber(configuration.daily_target),
        date: formatDate(configuration.daily_periods_from),
      }),
    );
  }
  if (!configuration.weekly_started) {
    initialParts.push(
      i18n.t('targets:schedule.weeklyStarts', {
        value: formatNumber(configuration.weekly_target),
        date: formatDate(configuration.weekly_periods_from),
      }),
    );
  }

  const pendingParts: string[] = [];
  if (configuration.next_daily_effective) {
    const nextVal =
      configuration.pending_daily_target ?? configuration.daily_target;
    pendingParts.push(
      i18n.t('targets:schedule.dailyChange', {
        value: formatNumber(nextVal),
        date: formatDate(configuration.next_daily_effective),
      }),
    );
  }
  if (configuration.next_weekly_effective) {
    const nextVal =
      configuration.pending_weekly_target ?? configuration.weekly_target;
    pendingParts.push(
      i18n.t('targets:schedule.weeklyChange', {
        value: formatNumber(nextVal),
        date: formatDate(configuration.next_weekly_effective),
      }),
    );
  }

  return {
    currentLine:
      currentParts.length > 0
        ? i18n.t('targets:schedule.current', {
            values: currentParts.join(' · '),
          })
        : i18n.t('targets:schedule.currentNotStarted'),
    initialStartLine:
      initialParts.length > 0
        ? i18n.t('targets:schedule.starts', {
            values: initialParts.join(' · '),
          })
        : null,
    pendingUpdateLine:
      pendingParts.length > 0
        ? i18n.t('targets:schedule.pendingUpdate', {
            values: pendingParts.join(' · '),
          })
        : null,
  };
}

/** `Date` → `YYYY-MM-DD` in local time (never UTC-shifted by `toISOString`). */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calendar range a period type implies for the day `now` falls in.
 *
 * Only a starting point for the form: the backend validates whatever range is
 * submitted, and only rejects overlapping ranges for the same employee and
 * period type.
 */
export function periodRange(
  period: PeriodType,
  now: Date = new Date(),
): { start: string; end: string } {
  if (period === 'DAILY') {
    return { start: toIsoDate(now), end: toIsoDate(now) };
  }

  if (period === 'WEEKLY') {
    // Weeks run Monday → Sunday, matching the backend's period boundaries.
    const offsetToMonday = (now.getDay() + 6) % 7;
    const start = new Date(now);
    start.setDate(now.getDate() - offsetToMonday);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    return { start: toIsoDate(start), end: toIsoDate(end) };
  }

  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

/** True for a real `YYYY-MM-DD` date; rejects shapes like `2026-02-31`. */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

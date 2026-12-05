/** Date helpers for the target form. Periods are calendar-based on the server. */

import type { PeriodType } from '@/lib/api/types';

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

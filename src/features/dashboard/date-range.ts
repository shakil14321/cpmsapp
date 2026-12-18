/**
 * Date-window helpers for the dashboard filter.
 *
 * The report endpoints take an inclusive `start_date`/`end_date` pair of
 * `YYYY-MM-DD` values in the server's local date. Everything here is built from
 * local calendar parts on purpose: `toISOString()` would shift the boundary by a
 * day for anyone east or west of UTC.
 */
import { getLanguage } from '@/i18n';
import { localizeDigits } from '@/lib/utils/format';

import type { DateRange } from './date-filter';

export interface DateWindow {
  start_date: string;
  end_date: string;
}

/** Inclusive look-back length in days for each preset. */
const RANGE_DAYS: Record<DateRange, number> = {
  today: 1,
  '7d': 7,
  '15d': 15,
  '30d': 30,
};

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

/** `Date` → `YYYY-MM-DD` using the device's local calendar day. */
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** `2026-12-10` → `18 Dec 2026` / `18 ডিসেম্বর 2026` (localized). */
export function formatIsoDay(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [year, month, day] = iso.split('-');
  const index = Number(month) - 1;
  if (index < 0 || index > 11) return iso;
  const bengali = getLanguage() === 'bn';
  const months = bengali ? BENGALI_MONTHS : MONTHS;
  const text = `${Number(day)} ${months[index]} ${year}`;
  return bengali ? localizeDigits(text) : text;
}

/**
 * Inclusive window ending today: `30d` covers today plus the 29 days before it,
 * which is what "Last 30 Days" means in the filter.
 */
export function rangeWindow(range: DateRange, today: Date = new Date()): DateWindow {
  const days = RANGE_DAYS[range];
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return { start_date: toIsoDate(start), end_date: toIsoDate(today) };
}

/** Human label for the resolved window, e.g. `4 Dec 2026 – 10 Dec 2026`. */
export function rangeLabel(range: DateRange, today: Date = new Date()): string {
  const { start_date, end_date } = rangeWindow(range, today);
  if (start_date === end_date) return formatIsoDay(start_date);
  return `${formatIsoDay(start_date)} – ${formatIsoDay(end_date)}`;
}

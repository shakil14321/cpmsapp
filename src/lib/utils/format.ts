/**
 * Display formatting helpers shared across screens.
 *
 * Output follows the active language:
 *  - English: `18 Dec 2026`, `1,500`, `BDT 1,500.00`
 *  - Bengali: `১৮ ডিসেম্বর ২০২৬`, `১,৫০০`, `১,৫০০.০০ টাকা`
 * Identifiers (order numbers, employee codes, phone numbers) keep their
 * original digits through `formatIdentifier` / plain strings.
 */
import { getLanguage, localeFor } from '@/i18n';

const ENGLISH_MONTHS = [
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

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toLocaleDigits(text: string): string {
  if (getLanguage() !== 'bn') return text;
  return text.replace(/[0-9]/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Localize digits in an already-formatted number string. */
export function localizeDigits(text: string): string {
  return toLocaleDigits(text);
}

/** Group-digit a count (e.g. 12345 → "12,345" / "১২,৩৪৫"). */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  try {
    return new Intl.NumberFormat(localeFor()).format(value);
  } catch {
    const grouped = new Intl.NumberFormat('en-GB').format(value);
    return toLocaleDigits(grouped);
  }
}

/** `"IN_PROGRESS"` / `"cutting_man"` → `"In progress"` / `"Cutting man"`. */
export function humanize(value: string): string {
  return value
    .toLowerCase()
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** First name from a full name for greetings ("Welcome back, Ada"). */
export function firstName(fullName: string | null | undefined): string {
  if (!fullName) return '';
  return fullName.trim().split(/\s+/)[0] ?? '';
}

/** `2026-12-04` → `4 Dec 2026` / `৪ ডিসেম্বর ২০২৬`. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const months = getLanguage() === 'bn' ? BENGALI_MONTHS : ENGLISH_MONTHS;
  const text = `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  return toLocaleDigits(text);
}

/** Date plus `HH:mm` in the same convention. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  return `${formatDate(iso)}, ${toLocaleDigits(time)}`;
}

/** Locale-aware percentage with at most one decimal (`25%` / `২৫%`). */
export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const rounded = Math.round(value * 10) / 10;
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(localeFor(), { maximumFractionDigits: 1 }).format(rounded);
  } catch {
    formatted = String(rounded);
  }
  return `${toLocaleDigits(formatted)}%`;
}

/**
 * Currency display using the POMS convention: `BDT 1,500.00` in English,
 * `১,৫০০.০০ টাকা` in Bengali. Values stay numeric internally.
 */
export function formatCurrency(value: number | null | undefined, currency = 'BDT'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  let amount: string;
  try {
    amount = new Intl.NumberFormat(localeFor(), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    amount = toLocaleDigits(
      new Intl.NumberFormat('en-GB', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(value),
    );
  }
  return getLanguage() === 'bn' ? `${amount} টাকা` : `${currency} ${amount}`;
}

/**
 * Identifiers (order numbers, employee codes, phone numbers, addresses) keep
 * their original digits and are never auto-translated.
 */
export function formatIdentifier(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

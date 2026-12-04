/** Display formatting helpers shared across screens. */

const numberFormatter = new Intl.NumberFormat();

/** Group-digit a count (e.g. 12345 → "12,345"). */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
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

/** `2026-12-04` → `4 Dec 2026` (locale-independent, safe on Hermes). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

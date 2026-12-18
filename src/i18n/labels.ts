/**
 * Display labels for known backend enum values.
 *
 * The backend keeps returning its raw codes (PENDING, COMPLETED, …); only the
 * on-screen label is translated. Unknown values are never guessed into a
 * translation — they stay humanized as before.
 */
import i18n from '@/i18n';

export type StatusGroup =
  | 'overall'
  | 'production'
  | 'target'
  | 'invitation'
  | 'period'
  | 'department'
  | 'scope'
  | 'holidayType';

function humanizeFallback(value: string): string {
  return value
    .toLowerCase()
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Translate a known enum code, or return the safe humanized fallback. */
export function enumLabel(
  group: StatusGroup,
  value: string | null | undefined,
  fallback?: string,
): string {
  if (!value) return fallback ?? '—';
  const key = `statuses:${group}.${value}`;
  if (i18n.exists(key)) return i18n.t(key);
  return fallback ?? humanizeFallback(value);
}

import { normalizeError, type ApiError } from '@/lib/api/errors';

/**
 * Map a backend error onto a react-hook-form screen.
 *
 * - field errors whose (possibly renamed) field exists in `fields` are set on
 *   that input;
 * * everything else — non-field messages and the envelope `detail` — is shown
 *   once in the screen-level error banner.
 *
 * Returns the normalised `ApiError` so callers can react to status codes
 * (e.g. 429 → start the lockout countdown).
 */
export function applyApiError(
  error: unknown,
  options: {
    /** Form field names that exist on the screen. */
    fields: string[];
    setError: (field: string, message: string) => void;
    setServerError: (message: string | null) => void;
    /** Server field name → form field name (e.g. email → identifier). */
    fieldMap?: Record<string, string>;
  },
): ApiError {
  const apiError = normalizeError(error);
  const unmapped: string[] = [];

  for (const [field, messages] of Object.entries(apiError.fieldErrors)) {
    const target = options.fieldMap?.[field] ?? field;
    if (options.fields.includes(target)) {
      options.setError(target, messages.join(' '));
    } else {
      unmapped.push(...messages);
    }
  }

  if (unmapped.length > 0) {
    options.setServerError(unmapped.join(' '));
  } else if (Object.keys(apiError.fieldErrors).length === 0) {
    options.setServerError(apiError.detail);
  } else {
    options.setServerError(null);
  }

  return apiError;
}

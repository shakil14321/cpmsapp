import { ErrorState } from '@/components/ui/error-state';

export { describeApiError } from '@/lib/api/error-copy';

/**
 * Compact inline error for one card, never a full-screen takeover.
 *
 * Kept as a named export because existing screens import it; the rendering is
 * the shared `ErrorState` primitive.
 */
export function ApiErrorState({
  error,
  onRetry,
  hint,
}: {
  error: unknown;
  onRetry?: () => void;
  hint?: string;
}) {
  return <ErrorState error={error} onRetry={onRetry} hint={hint} variant="inline" />;
}

import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { errorSummary, normalizeError } from '@/lib/api/errors';

/**
 * Turn a failed request into a title/description pair for inline display.
 *
 * The distinction between a denial and a missing record is deliberate: a 403
 * means the caller lacks the permission, while a 404 means the record is absent
 * or outside their scope. Collapsing both into "something went wrong" is what
 * makes access problems hard to diagnose.
 */
export function describeApiError(error: unknown): {
  title: string;
  description: string;
  /** Retrying cannot help a denial or a missing record. */
  retryable: boolean;
} {
  const apiError = normalizeError(error);

  if (apiError.isForbidden) {
    return {
      title: 'Permission denied',
      description: apiError.detail,
      retryable: false,
    };
  }
  if (apiError.isNotFound) {
    return {
      title: 'Not found',
      description: apiError.detail,
      retryable: false,
    };
  }
  // RBAC endpoints resolve the target with `services.get_user`, which answers
  // 400 `{"user": "User not found."}` rather than 404.
  if (apiError.fieldErrors.user) {
    return {
      title: 'User not found',
      description: apiError.fieldErrors.user.join(' '),
      retryable: false,
    };
  }
  if (apiError.isConflict) {
    return { title: 'Change refused', description: apiError.detail, retryable: false };
  }
  if (apiError.isNetworkError) {
    return {
      title: 'Cannot reach the server',
      description: apiError.detail,
      retryable: true,
    };
  }
  if (apiError.status === 400) {
    return {
      title: 'Request rejected',
      // `detail` is generic when DRF reports field errors; keep both.
      description: errorSummary(apiError),
      retryable: false,
    };
  }
  return { title: 'Something went wrong', description: apiError.detail, retryable: true };
}

/** Compact inline error for one card, never a full-screen takeover. */
export function ApiErrorState({
  error,
  onRetry,
  hint,
}: {
  error: unknown;
  onRetry?: () => void;
  hint?: string;
}) {
  const { title, description, retryable } = describeApiError(error);

  return (
    <View style={styles.box}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {description}
      </ThemedText>
      {hint ? (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      ) : null}
      {onRetry && retryable ? (
        <Button
          label="Retry"
          variant="secondary"
          onPress={onRetry}
          style={styles.retry}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: Spacing.one,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  retry: {
    marginTop: Spacing.one,
    minWidth: 120,
    alignSelf: 'flex-start',
  },
});

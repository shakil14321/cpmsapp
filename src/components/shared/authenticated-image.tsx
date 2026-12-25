import { Image } from 'expo-image';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ImagePreviewModal } from '@/components/shared/image-preview-modal';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchAuthenticatedImage } from '@/lib/api/client';
import { normalizeError } from '@/lib/api/errors';

type AuthenticatedImageProps = {
  /** Serializer image URL (permission-checked API path). */
  src: string | null | undefined;
  accessibilityLabel?: string;
  style?: StyleProp<ImageStyle & ViewStyle>;
  contentFit?: 'cover' | 'contain';
  /**
   * Changes whenever the bytes behind `src` may have changed (e.g. an order's
   * `updated_at`). It is appended as a cache-busting query parameter.
   */
  version?: string | number | null;
};

/**
 * Why an image is not on screen.
 *
 * A missing image and a failed request are different facts: the first means the
 * record has no image, the second means something went wrong while loading one.
 * Collapsing both into "No image" (the previous behaviour) hid expired sessions,
 * permission denials and unreachable hosts behind a label that looked like data.
 */
type FailureKind =
  | 'auth'
  | 'permission'
  | 'notFound'
  | 'network'
  | 'server'
  | 'decode'
  | 'unknown';

type Failure = { kind: FailureKind; status: number | null };

const FAILURE_LABELS: Record<FailureKind, string> = {
  auth: 'Session expired',
  permission: 'No access',
  notFound: 'Not available',
  network: 'No connection',
  server: 'Unavailable',
  decode: 'Cannot display',
  unknown: 'Unavailable',
};

/** 403 is a policy decision; everything else may be transient. */
const RETRYABLE: ReadonlySet<FailureKind> = new Set<FailureKind>([
  'auth',
  'notFound',
  'network',
  'server',
  'decode',
  'unknown',
]);

function failureFrom(error: unknown): Failure {
  const { status } = normalizeError(error);
  if (status === 401) return { kind: 'auth', status };
  if (status === 403) return { kind: 'permission', status };
  if (status === 404) return { kind: 'notFound', status };
  if (status === 0) return { kind: 'network', status };
  if (status >= 500) return { kind: 'server', status };
  return { kind: 'unknown', status };
}

type LoadState =
  | { status: 'loading' }
  | { status: 'loaded'; uri: string }
  | { status: 'failed'; failure: Failure };

/**
 * An order image.
 *
 * Order images are served by permission-checked endpoints, so a plain
 * `<Image source={{ uri }}>` cannot render them — it would send no bearer
 * token. The bytes are downloaded into the FileSystem cache by
 * `fetchAuthenticatedImage` and rendered from that local file URI.
 *
 * Concurrent mounts of the same image share one download. A failure is shown as
 * a distinguishable state with a tap-to-retry action and is cleared as soon as
 * `src` or `version` changes; retries are user-driven only, so there is no
 * automatic retry loop.
 */
export function AuthenticatedImage({
  src,
  accessibilityLabel,
  style,
  contentFit = 'cover',
  version,
}: AuthenticatedImageProps) {
  const theme = useTheme();

  const separator = src?.includes('?') ? '&' : '?';
  const requestUrl = src
    ? version
      ? `${src}${separator}v=${encodeURIComponent(String(version))}`
      : src
    : null;

  // The state is tagged with the URL it belongs to, so a changed `src` (or
  // version) falls back to loading by derivation instead of a reset effect.
  const [state, setState] = useState<{ url: string | null; value: LoadState }>({
    url: null,
    value: { status: 'loading' },
  });
  // Bumped by the retry action; it is the only thing that re-runs the effect.
  const [attempt, setAttempt] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!requestUrl) return;

    let cancelled = false;
    fetchAuthenticatedImage(requestUrl)
      .then((localUri) => {
        if (!cancelled) {
          setState({ url: requestUrl, value: { status: 'loaded', uri: localUri } });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const failure = failureFrom(error);
        if (__DEV__) {
          // Development diagnostics only: no token, no credentials, just the
          // outcome and the internal path that failed.
          console.warn(
            `[media] image request failed (${failure.kind}${
              failure.status === null ? '' : ` ${failure.status}`
            })`,
            requestUrl,
          );
        }
        setState({ url: requestUrl, value: { status: 'failed', failure } });
      });

    return () => {
      cancelled = true;
    };
  }, [requestUrl, attempt]);

  const retry = useCallback(() => {
    if (!requestUrl) return;
    setState({ url: requestUrl, value: { status: 'loading' } });
    setAttempt((value) => value + 1);
  }, [requestUrl]);

  const current: LoadState =
    !requestUrl || state.url !== requestUrl ? { status: 'loading' } : state.value;

  const placeholder = (children: ReactNode) => (
    <View
      style={[
        styles.placeholder,
        { backgroundColor: theme.backgroundElement },
        style,
      ]}
    >
      {children}
    </View>
  );

  if (!src) {
    return placeholder(
      <ThemedText type="small" themeColor="textSecondary">
        No image
      </ThemedText>,
    );
  }

  if (current.status === 'failed') {
    const { failure } = current;
    const canRetry = RETRYABLE.has(failure.kind);
    const label = FAILURE_LABELS[failure.kind];
    return (
      <Pressable
        style={({ pressed }) => [
          styles.placeholder,
          { backgroundColor: theme.backgroundElement },
          style,
          pressed && canRetry && styles.pressed,
        ]}
        onPress={canRetry ? retry : undefined}
        disabled={!canRetry}
        accessibilityRole={canRetry ? 'button' : undefined}
        accessibilityLabel={
          canRetry ? `${label}. Tap to retry.` : label
        }
      >
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {label}
        </ThemedText>
        {canRetry ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            Tap to retry
          </ThemedText>
        ) : null}
      </Pressable>
    );
  }

  if (current.status === 'loading') {
    return placeholder(<ActivityIndicator size="small" />);
  }

  return (
    <>
      <Pressable
        onPress={() => setPreviewOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={style}
      >
        <Image
          source={{ uri: current.uri }}
          accessibilityLabel={accessibilityLabel}
          contentFit={contentFit}
          transition={150}
          onError={() => {
            if (__DEV__) {
              console.warn('[media] image could not be decoded', requestUrl);
            }
            setState({
              url: requestUrl,
              value: { status: 'failed', failure: { kind: 'decode', status: null } },
            });
          }}
          style={style}
        />
      </Pressable>
      <ImagePreviewModal
        visible={previewOpen}
        uri={current.uri}
        onClose={() => setPreviewOpen(false)}
        accessibilityLabel={accessibilityLabel}
      />
    </>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.7,
  },
});

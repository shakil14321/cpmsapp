import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { fetchAuthenticatedImage } from '@/lib/api/client';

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
 * An order image.
 *
 * Order images are served by permission-checked endpoints, so a plain
 * `<Image source={{ uri }}>` cannot render them — it would send no bearer
 * token. The bytes are downloaded into the FileSystem cache by
 * `fetchAuthenticatedImage` and rendered from that local file URI.
 *
 * Concurrent mounts of the same image share one download.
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

  // The loaded result is tagged with the URL it belongs to, so a changed `src`
  // (or version) falls back to the loading state by derivation instead of by a
  // state reset inside the effect.
  const [loaded, setLoaded] = useState<{ url: string; uri: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!requestUrl) return;

    let cancelled = false;
    fetchAuthenticatedImage(requestUrl)
      .then((localUri) => {
        if (!cancelled) setLoaded({ url: requestUrl, uri: localUri });
      })
      .catch(() => {
        if (!cancelled) setFailedUrl(requestUrl);
      });

    return () => {
      cancelled = true;
    };
  }, [requestUrl]);

  const uri = loaded && loaded.url === requestUrl ? loaded.uri : null;
  const failed = failedUrl !== null && failedUrl === requestUrl;

  if (!src || failed) {
    return (
      <View
        style={[
          styles.placeholder,
          { backgroundColor: theme.backgroundElement },
          style,
        ]}
      >
        <ThemedText type="small" themeColor="textSecondary">
          No image
        </ThemedText>
      </View>
    );
  }

  if (!uri) {
    return (
      <View
        style={[
          styles.placeholder,
          { backgroundColor: theme.backgroundElement },
          style,
        ]}
      >
        <ActivityIndicator size="small" />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      accessibilityLabel={accessibilityLabel}
      contentFit={contentFit}
      transition={150}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
});

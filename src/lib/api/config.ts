import { Platform } from 'react-native';

/**
 * Central runtime configuration.
 *
 * Expo inlines `EXPO_PUBLIC_*` variables at bundle time — they MUST be
 * referenced with static dot notation (`process.env.EXPO_PUBLIC_X`); dynamic
 * access such as `process.env['EXPO_PUBLIC_X']` is not inlined and resolves to
 * undefined at runtime.
 *
 * Never store secrets in EXPO_PUBLIC_ variables: everything here is embedded
 * in the shipped JS bundle.
 */

/** Development fallback used when the env var is missing or malformed. */
const DEV_FALLBACK_API_BASE_URL = 'http://localhost:8000/api/v1';

function warn(message: string): void {
  if (__DEV__) {
    console.warn(`[config] ${message}`);
  }
}

/**
 * Resolve the API base URL.
 *
 * - Absolute `http(s)://…` URLs are used as-is (trailing slashes stripped).
 * - Relative paths (`/api/v1`) only work on web, where a document origin
 *   exists. React Native has no origin, so on native we fall back to the dev
 *   server default and log a warning.
 */
function resolveApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    if (Platform.OS === 'web') {
      return trimmed;
    }
    warn(
      'EXPO_PUBLIC_API_BASE_URL must be an absolute http(s) URL on native ' +
        '(relative paths have no origin in React Native). Using the dev fallback.',
    );
    return DEV_FALLBACK_API_BASE_URL;
  }

  if (trimmed.length > 0) {
    warn(
      `EXPO_PUBLIC_API_BASE_URL "${trimmed}" is not a valid URL. Using the dev fallback.`,
    );
  } else {
    warn('EXPO_PUBLIC_API_BASE_URL is not set. Using the dev fallback.');
  }
  return DEV_FALLBACK_API_BASE_URL;
}

/** Strip the path from an absolute URL to get the origin (no `URL` API dependency). */
function resolveApiOrigin(baseUrl: string): string {
  const match = /^(https?:\/\/[^/]+)/i.exec(baseUrl);
  if (match) {
    return match[1];
  }
  if (baseUrl.startsWith('/') && Platform.OS === 'web') {
    // Relative base on web: the origin is the current document origin.
    return '';
  }
  return '';
}

const apiBaseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL ?? '');

export const config = {
  /** API root without a trailing slash, e.g. `https://host:8000/api/v1`. */
  apiBaseUrl,
  /** Scheme + host + port, used to resolve media URLs; '' when relative. */
  apiOrigin: resolveApiOrigin(apiBaseUrl),
  /** Display name used in headers and about screens. */
  appName: process.env.EXPO_PUBLIC_APP_NAME ?? 'POMS Mobile',
  /** True in `expo start` / debug builds. */
  isDev: __DEV__,
} as const;

export type AppConfig = typeof config;

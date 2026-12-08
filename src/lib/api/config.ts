import Constants from 'expo-constants';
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

/** Development fallback used when nothing else resolves. */
const DEV_FALLBACK_API_BASE_URL = 'http://localhost:8000/api/v1';

/** Port the Django dev server listens on; override with `EXPO_PUBLIC_API_PORT`. */
const DEV_API_PORT = (process.env.EXPO_PUBLIC_API_PORT ?? '').trim() || '8000';

function warn(message: string): void {
  if (__DEV__) {
    console.warn(`[config] ${message}`);
  }
}

function isIPv4(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

function isLoopbackHost(host: string): boolean {
  return host === 'localhost' || host === '::1' || /^127\./.test(host);
}

/**
 * True for hosts that only identify a machine from the inside: loopback,
 * emulator aliases and RFC 1918 LAN addresses. Such values in `.env` are
 * machine-specific and go stale when DHCP hands out a new IP.
 */
function isMachineLocalHost(host: string): boolean {
  return (
    isLoopbackHost(host) ||
    host === '0.0.0.0' ||
    host === '10.0.2.2' || // Android emulator's alias for the host machine
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

/** Hostname without port, from an absolute http(s) URL. */
function hostnameOf(url: string): string | null {
  const match = /^https?:\/\/([^/:]+)(?::\d+)?/i.exec(url);
  return match ? match[1].toLowerCase() : null;
}

/**
 * Host of the machine serving this JS bundle, as reported by the dev server
 * (`"192.168.1.20:8081"`). Null in production builds and standalone apps.
 */
function devServerHost(): string | null {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;
  const host = hostUri.split('/')[0]?.split(':')[0]?.trim().toLowerCase();
  return host || null;
}

/**
 * Best guess at the API root during development: talk to the same machine that
 * serves the bundle, on the Django port. A physical device therefore keeps
 * working when the laptop's LAN IP changes, with no `.env` edit.
 *
 * Returns null when there is no usable machine address (e.g. `--tunnel`), so
 * the configured value wins instead of a wrong guess.
 */
function detectedDevApiBaseUrl(): string | null {
  if (!__DEV__) return null;

  const host = devServerHost();
  if (host && isIPv4(host) && !isLoopbackHost(host)) {
    return `http://${host}:${DEV_API_PORT}/api/v1`;
  }

  // Simulator / emulator: the dev server runs on this same machine.
  if (Platform.OS === 'web') return null;
  if (host && isLoopbackHost(host)) {
    return Platform.OS === 'android'
      ? `http://10.0.2.2:${DEV_API_PORT}/api/v1`
      : `http://localhost:${DEV_API_PORT}/api/v1`;
  }

  return null;
}

/**
 * Resolve the API base URL.
 *
 * - Absolute `http(s)://…` URLs are used as-is (trailing slashes stripped),
 *   except in development when they point at a machine-local host: those are
 *   replaced by the address the bundle was actually served from, so a stale
 *   `.env` LAN IP cannot break a physical device.
 * - Relative paths (`/api/v1`) only work on web, where a document origin
 *   exists. React Native has no origin, so on native we fall back to the
 *   detected host, then to the dev server default.
 */
function resolveApiBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  const detected = detectedDevApiBaseUrl();

  if (/^https?:\/\//i.test(trimmed)) {
    const host = hostnameOf(trimmed);
    if (__DEV__ && host && isMachineLocalHost(host) && detected) {
      warn(
        `EXPO_PUBLIC_API_BASE_URL points at "${host}", which is device-local. ` +
          `Using the Expo dev server host instead: ${detected}`,
      );
      return detected;
    }
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    if (Platform.OS === 'web') {
      return trimmed;
    }
    warn(
      'EXPO_PUBLIC_API_BASE_URL must be an absolute http(s) URL on native ' +
        '(relative paths have no origin in React Native). Using a detected host.',
    );
    return detected ?? DEV_FALLBACK_API_BASE_URL;
  }

  if (trimmed.length > 0) {
    warn(
      `EXPO_PUBLIC_API_BASE_URL "${trimmed}" is not a valid URL. Using a detected host.`,
    );
  } else if (detected) {
    warn(`EXPO_PUBLIC_API_BASE_URL is not set. Using the detected host: ${detected}`);
  } else {
    warn('EXPO_PUBLIC_API_BASE_URL is not set. Using the dev fallback.');
  }

  return detected ?? DEV_FALLBACK_API_BASE_URL;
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

/**
 * Path prefix that precedes the API in the configured base URL.
 *
 * A deployment can mount the API below a path (`https://host/poms/api/v1`).
 * Serializer links are always `/api/v1/...`, so this prefix is what has to be
 * re-inserted when a media URL is resolved against the configured origin.
 */
function resolveApiPathPrefix(baseUrl: string): string {
  const match = /^https?:\/\/[^/]+(\/.*)?$/i.exec(baseUrl);
  const path = (match?.[1] ?? '').replace(/\/+$/, '');
  const index = path.indexOf('/api/v1');
  return index > 0 ? path.slice(0, index) : '';
}

const apiBaseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL ?? '');

export const config = {
  /** API root without a trailing slash, e.g. `https://host:8000/api/v1`. */
  apiBaseUrl,
  /** Scheme + host + port, used to resolve media URLs; '' when relative. */
  apiOrigin: resolveApiOrigin(apiBaseUrl),
  /** Path between the origin and `/api/v1`, e.g. `/poms`; '' normally. */
  apiPathPrefix: resolveApiPathPrefix(apiBaseUrl),
  /** Display name used in headers and about screens. */
  appName: process.env.EXPO_PUBLIC_APP_NAME ?? 'POMS Mobile',
  /** True in `expo start` / debug builds. */
  isDev: __DEV__,
} as const;

export type AppConfig = typeof config;

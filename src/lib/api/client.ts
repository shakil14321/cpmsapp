/**
 * Central HTTP client.
 *
 * Responsibilities:
 *  - attach the bearer access token to every request;
 *  - refresh an expired access token exactly once per expiry and replay the
 *    queued requests (no request storms, no duplicate refreshes);
 *  - normalise every failure into `ApiError`;
 *  - download authenticated binary media (order images are not public URLs).
 *
 * Ported from the web client (`pms/frontend/src/lib/api/client.ts`) with the
 * media path adapted for React Native: there is no `URL.createObjectURL`, so
 * authenticated images are downloaded to the FileSystem cache instead.
 *
 * Never log tokens or credentials.
 */
import {
  create as createAxios,
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { Directory, File, Paths } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';

import { config } from './config';
import { ApiError, normalizeError } from './errors';
import { resolveMediaUrlFor } from './media-url';
import { tokenStore } from './tokens';

const baseConfig: AxiosRequestConfig = {
  baseURL: config.apiBaseUrl,
  timeout: 30_000,
  headers: { Accept: 'application/json' },
};

export const http: AxiosInstance = createAxios(baseConfig);

/**
 * Interceptor-free instance for auth calls that must not run the bearer /
 * refresh machinery (e.g. the refresh call itself would recurse).
 */
const bareHttp: AxiosInstance = createAxios({
  timeout: 30_000,
  headers: { Accept: 'application/json' },
});

/** Requests that must never trigger a refresh attempt. */
const AUTH_FREE_PATHS = [
  '/auth/login/',
  '/auth/refresh/',
  '/auth/password/forgot/',
  '/auth/password/reset/',
  '/auth/email/verify/',
  '/invitations/accept/',
];

let refreshPromise: Promise<string> | null = null;
/** Replaced by the session layer so the client stays free of router imports. */
let onSessionExpired: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

http.interceptors.request.use(async (request: InternalAxiosRequestConfig) => {
  // The first request of a cold start must wait for SecureStore hydration.
  await tokenStore.ready();
  const token = tokenStore.access;
  if (token) {
    request.headers.set('Authorization', `Bearer ${token}`);
  }
  return request;
});

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const request = error.config as
      | (InternalAxiosRequestConfig & { _pomsRetry?: boolean })
      | undefined;
    const status = error.response?.status;
    const url = request?.url ?? '';
    const isAuthFree = AUTH_FREE_PATHS.some((path) => url.includes(path));

    if (status === 401 && request && !request._pomsRetry && !isAuthFree) {
      request._pomsRetry = true;
      const refreshToken = tokenStore.refresh;
      if (!refreshToken) {
        expireSession();
        throw normalizeError(error);
      }
      try {
        const newAccess = await refreshAccessToken(refreshToken);
        request.headers.set('Authorization', `Bearer ${newAccess}`);
        return http.request(request);
      } catch {
        expireSession();
        throw new ApiError({
          message: 'Your session has expired. Please sign in again.',
          status: 401,
        });
      }
    }

    throw normalizeError(error);
  },
);

async function refreshAccessToken(refreshToken: string): Promise<string> {
  // Collapse concurrent refreshes into one network call.
  if (!refreshPromise) {
    refreshPromise = (async () => {
      // Uses a bare instance: the shared one would recurse on 401.
      const response = await bareHttp.post<{
        access: string;
        refresh?: string;
      }>(
        `${config.apiBaseUrl}/auth/refresh/`,
        { refresh: refreshToken },
        { headers: { 'Content-Type': 'application/json' }, timeout: 30_000 },
      );
      const { access, refresh } = response.data;
      await tokenStore.set({ access, refresh: refresh ?? refreshToken });
      return access;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

/**
 * Force a refresh outside the 401 interceptor (used by the media loader,
 * which bypasses the shared instance). Returns the new access token.
 */
export async function forceRefreshAccessToken(): Promise<string> {
  const refreshToken = tokenStore.refresh;
  if (!refreshToken) {
    expireSession();
    throw new ApiError({
      message: 'Your session has expired. Please sign in again.',
      status: 401,
    });
  }
  return refreshAccessToken(refreshToken);
}

function expireSession(): void {
  void tokenStore.clear();
  onSessionExpired?.();
}

/** Small typed helpers so endpoint modules stay declarative. */
export async function get<T>(
  url: string,
  params?: Record<string, unknown>,
  configOverride?: AxiosRequestConfig,
): Promise<T> {
  const response = await http.get<T>(url, {
    params: pruneParams(params),
    ...configOverride,
  });
  return response.data;
}

export async function post<T>(
  url: string,
  body?: unknown,
  configOverride?: AxiosRequestConfig,
): Promise<T> {
  const response = await http.post<T>(url, body, configOverride);
  return response.data;
}

export async function patch<T>(
  url: string,
  body?: unknown,
  configOverride?: AxiosRequestConfig,
): Promise<T> {
  const response = await http.patch<T>(url, body, configOverride);
  return response.data;
}

export async function put<T>(
  url: string,
  body?: unknown,
  configOverride?: AxiosRequestConfig,
): Promise<T> {
  const response = await http.put<T>(url, body, configOverride);
  return response.data;
}

export async function del<T = void>(
  url: string,
  configOverride?: AxiosRequestConfig,
): Promise<T> {
  const response = await http.delete<T>(url, configOverride);
  return response.data;
}

/**
 * Resolve a media link to a full request URL.
 *
 * Serializers embed the origin they were called with — the request `Host` — and
 * a phone cannot necessarily route to it (loopback, proxy-rewritten host, LAN
 * IP, `http://` on a release build). Internal `/api` paths are therefore rebased
 * onto this device's configured API origin; external hosts (a future CDN) are
 * preserved verbatim. The policy lives in `media-url.ts`.
 */
export function resolveMediaUrl(url: string): string {
  return resolveMediaUrlFor(url, config);
}

/**
 * Fetch an authenticated image and return a local file URI for it.
 *
 * Order images are served by permission-checked endpoints, not public media
 * paths, so a plain `<Image source={{ uri }}>` cannot be used directly: it
 * cannot send the bearer token. This downloads the bytes with the token
 * attached into the FileSystem cache and returns the cached file URI.
 *
 * The cache key is a hash of the full URL — callers that can change an image
 * behind a stable URL (e.g. regenerated card previews) should append a
 * version query parameter (`?v=<updated_at>`) to bust it.
 *
 * Concurrent requests for the same URL share one download.
 */
const mediaInflight = new Map<string, Promise<string>>();
/** Last successfully downloaded file per resolved URL, for offline fallback. */
const mediaCache = new Map<string, string>();
const MEDIA_DIR_NAME = 'poms-media';
/** `expo/fetch` does not honour the axios timeout, so media gets its own. */
const MEDIA_TIMEOUT_MS = 30_000;

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

/** Every extension the cache may have used, for lookup after a restart. */
const CACHE_EXTENSIONS = ['.png', '.jpg', '.webp', '.gif'];

/** Stable FNV-1a hash → filesystem-safe cache file name. */
function cacheKeyFor(url: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < url.length; i++) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function mediaDirectory(): Directory {
  const dir = new Directory(Paths.cache, MEDIA_DIR_NAME);
  if (!dir.exists) dir.create();
  return dir;
}

/**
 * User-facing message for a media HTTP status.
 *
 * The image component derives a distinguishable state (session expired / no
 * access / not found / network / server) from the status of the thrown
 * `ApiError`; the wording here is the message carried alongside it.
 */
function mediaMessageForStatus(status: number): string {
  switch (status) {
    case 0:
      return 'The server could not be reached. Check your connection and try again.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to view this image.';
    case 404:
      return 'This image is no longer available.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      return status >= 500
        ? 'The server could not deliver this image. Please try again.'
        : 'The image could not be loaded.';
  }
}

function mediaFailure(status: number, message?: string): ApiError {
  return new ApiError({
    message: message ?? mediaMessageForStatus(status),
    status,
    isNetworkError: status === 0,
  });
}

/** A previously downloaded copy of `key`, if the file is still on disk. */
function cachedMediaUri(directory: Directory, key: string): string | null {
  const remembered = mediaCache.get(key);
  if (remembered) {
    try {
      if (new File(remembered).exists) return remembered;
    } catch {
      // Purged or unreadable: fall through to a fresh disk scan.
    }
    mediaCache.delete(key);
  }
  const name = cacheKeyFor(key);
  for (const extension of CACHE_EXTENSIONS) {
    const candidate = new File(directory, `${name}${extension}`);
    if (candidate.exists) {
      mediaCache.set(key, candidate.uri);
      return candidate.uri;
    }
  }
  return null;
}

/**
 * Download one authenticated image into the FileSystem cache.
 *
 * Failure handling:
 *  - 401 refreshes the access token once (single-flight in the shared client)
 *    and retries; a second 401 ends the session.
 *  - 403 / 404 / 5xx become typed `ApiError`s with the status preserved.
 *  - Transport failures and the 30 s timeout become status 0 (network).
 *  - A previously cached copy is served when the network or the server fails,
 *    so a transient outage never replaces a valid image with an error.
 */
async function downloadAuthenticatedImage(url: string): Promise<string> {
  const target = resolveMediaUrl(url);
  const directory = mediaDirectory();

  const requestImage = async (attempt: number): Promise<string> => {
    await tokenStore.ready();
    const token = tokenStore.access;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MEDIA_TIMEOUT_MS);

    try {
      let response: Awaited<ReturnType<typeof expoFetch>>;
      try {
        response = await expoFetch(target, {
          // Order images are streamed by FileResponse/HttpResponse endpoints, so
          // the Accept header does not describe the body. `*/*` keeps the
          // request acceptable to Django's content negotiation; `image/*` only
          // works on backends that opt out of renderer negotiation (MIFix.md).
          headers: token
            ? { Authorization: `Bearer ${token}`, Accept: '*/*' }
            : { Accept: '*/*' },
          signal: controller.signal,
        });
      } catch {
        throw mediaFailure(
          0,
          controller.signal.aborted
            ? 'The image request timed out. Please try again.'
            : undefined,
        );
      }

      if (response.status === 401) {
        if (attempt === 0 && tokenStore.refresh) {
          try {
            await forceRefreshAccessToken();
          } catch {
            expireSession();
            throw mediaFailure(401);
          }
          return requestImage(attempt + 1);
        }
        expireSession();
        throw mediaFailure(401);
      }

      if (!response.ok) throw mediaFailure(response.status);

      const contentType = (response.headers.get('content-type') ?? '')
        .split(';')[0]
        ?.trim()
        .toLowerCase();
      const extension =
        (contentType ? MIME_EXTENSIONS[contentType] : undefined) ?? '.jpg';

      let bytes: Uint8Array;
      try {
        bytes = await response.bytes();
      } catch {
        throw mediaFailure(0);
      }

      const file = new File(directory, `${cacheKeyFor(target)}${extension}`);
      try {
        await file.write(bytes);
      } catch {
        throw mediaFailure(0, 'The image could not be stored on this device.');
      }
      mediaCache.set(target, file.uri);
      return file.uri;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await requestImage(0);
  } catch (error) {
    const apiError = normalizeError(error);
    // Keep the last good image for outages; never for an authorization change.
    if (apiError.status === 0 || apiError.status >= 500) {
      const cached = cachedMediaUri(directory, target);
      if (cached) return cached;
    }
    throw apiError;
  }
}

export function fetchAuthenticatedImage(url: string): Promise<string> {
  const key = resolveMediaUrl(url);
  let pending = mediaInflight.get(key);
  if (!pending) {
    pending = downloadAuthenticatedImage(key).finally(() => {
      mediaInflight.delete(key);
    });
    mediaInflight.set(key, pending);
  }
  return pending;
}

/** Drop empty values so the API does not receive `?status=` filters. */
export function pruneParams(
  params?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!params) return undefined;
  const entries = Object.entries(params).filter(([, value]) => {
    if (value === undefined || value === null || value === '') return false;
    if (Array.isArray(value) && value.length === 0) return false;
    return true;
  });
  return Object.fromEntries(entries);
}

/** Build a query object for list endpoints (page, filters, search, ordering). */
export interface ListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  [key: string]: unknown;
}

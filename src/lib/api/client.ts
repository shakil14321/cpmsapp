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
 * Serializers return either an absolute URL or a versioned path such as
 * `/api/v1/orders/{id}/original-image/`. Absolute paths already contain the
 * base prefix, so `baseURL` must not be prepended again — and on native a
 * leading-slash path has no origin, so it is resolved against `apiOrigin`.
 */
export function resolveMediaUrl(url: string): string {
  if (!url.startsWith('/')) return url; // Already an absolute http(s) URL.
  if (config.apiOrigin) return `${config.apiOrigin}${url}`;
  return url; // Relative base (web only): resolve against the document origin.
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
const MEDIA_DIR_NAME = 'poms-media';

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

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

async function downloadAuthenticatedImage(url: string): Promise<string> {
  const target = resolveMediaUrl(url);
  const dir = mediaDirectory();

  const requestImage = async (attempt: number): Promise<string> => {
    await tokenStore.ready();
    const token = tokenStore.access;
    const response = await expoFetch(target, {
      headers: token
        ? { Authorization: `Bearer ${token}`, Accept: 'image/*' }
        : { Accept: 'image/*' },
    });

    if (response.status === 401 && attempt === 0 && tokenStore.refresh) {
      // Access token expired mid-session: refresh once and retry.
      await forceRefreshAccessToken();
      return requestImage(attempt + 1);
    }
    if (!response.ok) {
      throw new ApiError({
        message:
          response.status === 403
            ? 'You do not have permission to view this image.'
            : 'The image could not be loaded.',
        status: response.status,
      });
    }

    const contentType = (response.headers.get('content-type') ?? '')
      .split(';')[0]
      ?.trim()
      .toLowerCase();
    const extension =
      (contentType ? MIME_EXTENSIONS[contentType] : undefined) ?? '.jpg';
    const file = new File(dir, `${cacheKeyFor(url)}${extension}`);
    await file.write(await response.bytes());
    return file.uri;
  };

  return requestImage(0);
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

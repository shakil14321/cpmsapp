/**
 * Media URL resolution (pure, no React Native / Expo imports).
 *
 * Order image links come from `OrderSerializer` / `OrderImageSerializer` as
 * absolute URLs built from the *request* Host, or as paths when a serializer
 * runs without request context. The origin is therefore decided by whichever
 * host the backend saw — a loopback address, a proxy-rewritten host or a LAN IP
 * that a phone cannot reach — while every JSON call uses the device's own
 * configured API base URL. That mismatch is why web rendered images and mobile
 * did not.
 *
 * Policy, applied to every media link:
 *
 *  1. A path starting with `/api` is an internal POMS endpoint. It is resolved
 *     against the configured API origin no matter which host the server echoed,
 *     and a deployment path prefix (`/poms/api/v1`) is inserted exactly once.
 *  2. Any other path (`/media/...`, `/static/...`, `/images/...`) belongs to
 *     whoever serves the API origin.
 *  3. Any absolute URL whose path is not an internal API path is returned
 *     verbatim, so a CDN or external media host keeps working.
 *  4. Non-HTTP URLs (`data:`, `blob:`, `file:`) are returned verbatim.
 *  5. Path and query are copied exactly as received: nothing is decoded,
 *     encoded or re-ordered, so escaped characters and signed query strings
 *     survive unchanged.
 *
 * When `apiOrigin` is empty (web build with a relative API base) internal URLs
 * are reduced to their path so the browser resolves them against the document
 * origin — in development that is the Vite proxy.
 */

export interface MediaUrlConfig {
  /** `scheme://host[:port]` of the configured API, or '' when relative. */
  apiOrigin: string;
  /** Path preceding `/api/v1` in the configured base, e.g. `/poms`. */
  apiPathPrefix: string;
}

/** `scheme://authority/path?query#hash` — matched without using the URL API. */
const ABSOLUTE_URL_RE =
  /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/i;

/** Internal API endpoints all live below `/api`. */
const INTERNAL_API_PATH_RE = /^\/api(?:\/|$)/;

export function isInternalApiPath(path: string): boolean {
  return INTERNAL_API_PATH_RE.test(path);
}

/**
 * Insert the deployment path prefix ahead of an internal API path.
 *
 * Idempotent: a path that already carries the prefix is left untouched, so a
 * rebased URL can never grow a second `/poms`.
 */
export function applyApiPathPrefix(path: string, prefix: string): string {
  const clean = (prefix ?? '').replace(/\/+$/, '');
  if (!clean) return path;
  if (path === clean || path.startsWith(`${clean}/`)) return path;
  return isInternalApiPath(path) ? `${clean}${path}` : path;
}

/**
 * Resolve one media link according to the policy above.
 *
 * `url` is returned unchanged when it is not an internal API URL, which keeps
 * external CDNs, data URIs and already-relative external references intact.
 */
export function resolveMediaUrlFor(url: string, config: MediaUrlConfig): string {
  const value = url.trim();
  if (!value) return url;

  const absolute = ABSOLUTE_URL_RE.exec(value);
  if (absolute) {
    const scheme = (absolute[1] ?? '').toLowerCase();
    // `data:`, `blob:` and `file:` are not HTTP resources: never rebase them.
    if (scheme !== 'http' && scheme !== 'https') return value;

    const path = absolute[3] ?? '';
    // External media host (CDN) — preserve the URL exactly as sent.
    if (!isInternalApiPath(path)) return value;

    const suffix = `${absolute[4] ?? ''}${absolute[5] ?? ''}`;
    const resolvedPath = applyApiPathPrefix(path, config.apiPathPrefix);
    return config.apiOrigin
      ? `${config.apiOrigin}${resolvedPath}${suffix}`
      : `${resolvedPath}${suffix}`;
  }

  // Protocol-relative URL (`//host/path`): apply the same internal-path rule.
  if (value.startsWith('//')) {
    const relative = /^\/\/([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/.exec(value);
    if (!relative) return value;
    const path = relative[2] ?? '';
    if (!isInternalApiPath(path)) return value;
    const suffix = `${relative[3] ?? ''}${relative[4] ?? ''}`;
    const resolvedPath = applyApiPathPrefix(path, config.apiPathPrefix);
    return config.apiOrigin
      ? `${config.apiOrigin}${resolvedPath}${suffix}`
      : `${resolvedPath}${suffix}`;
  }

  // Relative path such as `/api/v1/orders/{id}/images/{id}/generated-image/`.
  if (value.startsWith('/')) {
    const resolvedPath = applyApiPathPrefix(value, config.apiPathPrefix);
    return config.apiOrigin ? `${config.apiOrigin}${resolvedPath}` : resolvedPath;
  }

  // Anything else (bare host, malformed value) is not a media URL we can fix.
  return value;
}

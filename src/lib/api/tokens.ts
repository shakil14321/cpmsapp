/**
 * Token storage — SecureStore-backed with an in-memory mirror.
 *
 * The backend issues stateless JWTs (no httpOnly-cookie option), so tokens
 * live in the device keychain via `expo-secure-store`. SecureStore is
 * asynchronous, therefore:
 *
 *  - `ready()` must be awaited once before the first read (the HTTP client's
 *    request interceptor and the session bootstrap both do this);
 *  - after hydration, `access` / `refresh` / `hasSession()` are synchronous
 *    reads against the in-memory mirror, and writes update the mirror
 *    synchronously before persisting — a replayed request therefore sees the
 *    refreshed token without waiting on disk I/O.
 *
 * Never log token values.
 */
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'poms_access_token';
const REFRESH_KEY = 'poms_refresh_token';

let accessToken: string | null = null;
let refreshToken: string | null = null;
let readyPromise: Promise<void> | null = null;

async function persist(key: string, value: string | null): Promise<void> {
  try {
    if (value === null) {
      await SecureStore.deleteItemAsync(key);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    // Non-fatal: the in-memory copy stays authoritative for this run.
  }
}

export const tokenStore = {
  get access(): string | null {
    return accessToken;
  },

  get refresh(): string | null {
    return refreshToken;
  },

  /** Hydrate the in-memory mirror from SecureStore. Idempotent. */
  ready(): Promise<void> {
    if (!readyPromise) {
      readyPromise = (async () => {
        try {
          const [access, refresh] = await Promise.all([
            SecureStore.getItemAsync(ACCESS_KEY),
            SecureStore.getItemAsync(REFRESH_KEY),
          ]);
          accessToken = access;
          refreshToken = refresh;
        } catch {
          accessToken = null;
          refreshToken = null;
        }
      })();
    }
    return readyPromise;
  },

  /** True once a token pair exists in memory (call `ready()` first). */
  hasSession(): boolean {
    return Boolean(accessToken || refreshToken);
  },

  set(tokens: { access?: string | null; refresh?: string | null }): Promise<void> {
    const writes: Promise<void>[] = [];
    if (tokens.access !== undefined) {
      accessToken = tokens.access;
      writes.push(persist(ACCESS_KEY, tokens.access));
    }
    if (tokens.refresh !== undefined) {
      refreshToken = tokens.refresh;
      writes.push(persist(REFRESH_KEY, tokens.refresh));
    }
    return Promise.all(writes).then(() => undefined);
  },

  clear(): Promise<void> {
    accessToken = null;
    refreshToken = null;
    return Promise.all([
      persist(ACCESS_KEY, null),
      persist(REFRESH_KEY, null),
    ]).then(() => undefined);
  },
};

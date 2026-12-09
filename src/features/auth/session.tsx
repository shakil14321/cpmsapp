/**
 * Session + authorization state.
 *
 * Authorization data comes exclusively from the backend. The token carries no
 * permission claims; `GET /rbac/users/{id}/effective-permissions/` is the
 * single source of truth and is refreshed whenever roles or scopes may have
 * changed.
 *
 * Hiding navigation or buttons based on these checks is a usability affordance
 * — never a security boundary. The backend re-checks every request and answers
 * 403 when access is missing, which the UI renders as a permission-denied
 * state.
 *
 * Mobile differences from the web session:
 *  - tokens live in SecureStore (hydrated asynchronously before first use);
 *  - the last-known user is cached in AsyncStorage so a cold start can render
 *    identity immediately while `/auth/me/` refreshes in the background.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { setSessionExpiredHandler } from '@/lib/api/client';
import { normalizeError } from '@/lib/api/errors';
import type { ScopeType } from '@/lib/api/types';
import { tokenStore } from '@/lib/api/tokens';
import { useUiStore } from '@/store/use-ui-store';

import { authApi } from './api';
import type { AuthUser, EffectivePermissions } from './types';

const USER_CACHE_KEY = 'poms.user';

type SessionStatus = 'loading' | 'authenticated' | 'anonymous';

interface SessionContextValue {
  status: SessionStatus;
  user: AuthUser | null;
  access: EffectivePermissions | null;
  /** True when the account cannot even resolve its own permissions (403). */
  accessDenied: boolean;
  /**
   * True when the permission snapshot failed for a non-403 reason (network,
   * 5xx). Distinguished from `accessDenied` so the shell can offer a retry
   * instead of spinning forever on a transient error.
   */
  accessError: boolean;
  isSuperuser: boolean;
  can: (permission: string) => boolean;
  canAny: (...permissions: string[]) => boolean;
  hasScope: (permission: string, scope: ScopeType) => boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshAccess: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (user: AuthUser) => void;
}

const SessionContext = React.createContext<SessionContextValue | null>(null);

async function readCachedUser(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'id' in parsed) {
      return parsed as AuthUser;
    }
    return null;
  } catch {
    return null;
  }
}

async function writeCachedUser(user: AuthUser | null): Promise<void> {
  try {
    if (user === null) {
      await AsyncStorage.removeItem(USER_CACHE_KEY);
    } else {
      await AsyncStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
    }
  } catch {
    // Non-fatal: the session still works for this run.
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = React.useState<SessionStatus>('loading');
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [access, setAccess] = React.useState<EffectivePermissions | null>(null);
  const [accessDenied, setAccessDenied] = React.useState(false);
  const [accessError, setAccessError] = React.useState(false);

  const clearSession = React.useCallback(async () => {
    await tokenStore.clear();
    await writeCachedUser(null);
    setUser(null);
    setAccess(null);
    setAccessDenied(false);
    setAccessError(false);
    setStatus('anonymous');
    queryClient.clear();
  }, [queryClient]);

  // A failed token refresh means the session is gone: drop all local state and
  // leave a flag so the sign-in screen can explain why the user is back there.
  // An explicit sign-out does not set it — that was a choice, not an expiry.
  React.useEffect(() => {
    setSessionExpiredHandler(() => {
      useUiStore.getState().markSessionExpired();
      void clearSession();
    });
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  const loadAccess = React.useCallback(async (userId: string) => {
    try {
      const snapshot = await authApi.effectivePermissions(userId);
      setAccess(snapshot);
      setAccessDenied(false);
      setAccessError(false);
    } catch (error) {
      const apiError = normalizeError(error);
      if (apiError.isUnauthorized) throw apiError;
      // 403: the account cannot even resolve its own permissions. Keep the
      // session but treat every gated feature as unavailable.
      setAccess(null);
      setAccessDenied(apiError.isForbidden);
      // Anything else (offline, 5xx) is retryable rather than a denial.
      setAccessError(!apiError.isForbidden);
    }
  }, []);

  const refreshAccess = React.useCallback(async () => {
    const id = user?.id;
    if (!id) return;
    await loadAccess(id);
  }, [user?.id, loadAccess]);

  const refreshUser = React.useCallback(async () => {
    try {
      const fresh = await authApi.me();
      setUser(fresh);
      await writeCachedUser(fresh);
    } catch (error) {
      const apiError = normalizeError(error);
      if (apiError.isUnauthorized) {
        await clearSession();
        return;
      }
      // A 403 here only means the profile endpoint is not permitted; the
      // identity we already hold from login remains valid.
    }
  }, [clearSession]);

  /** Bootstrap: hydrate tokens, validate the session, resolve access. */
  React.useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      await tokenStore.ready();
      if (cancelled) return;

      if (!tokenStore.hasSession()) {
        setStatus('anonymous');
        return;
      }

      try {
        const cached = await readCachedUser();
        if (cancelled) return;

        if (cached) {
          setUser(cached);
          setStatus('authenticated');
          await Promise.all([
            loadAccess(cached.id).catch(() => undefined),
            refreshUser(),
          ]);
          return;
        }

        // No cached identity: the profile is the only way to learn our id.
        const me = await authApi.me();
        if (cancelled) return;
        setUser(me);
        await writeCachedUser(me);
        setStatus('authenticated');
        await loadAccess(me.id).catch(() => undefined);
      } catch {
        if (!cancelled) await clearSession();
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
    // Runs once per mount: later changes are handled by the mutations below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = React.useCallback(
    async (identifier: string, password: string) => {
      // Clear any stale state before establishing a new session.
      await tokenStore.clear();
      setAccess(null);
      setAccessDenied(false);
      setAccessError(false);
      const response = await authApi.login(identifier, password);
      await tokenStore.set({
        access: response.access,
        refresh: response.refresh,
      });
      setUser(response.user);
      await writeCachedUser(response.user);
      setStatus('authenticated');
      queryClient.clear();
      await loadAccess(response.user.id).catch(() => undefined);
      return response.user;
    },
    [loadAccess, queryClient],
  );

  const logout = React.useCallback(async () => {
    const refresh = tokenStore.refresh;
    if (refresh) {
      // Best effort: even if blacklisting fails the local session is dropped.
      await authApi.logout(refresh).catch(() => undefined);
    }
    await clearSession();
  }, [clearSession]);

  const updateUser = React.useCallback((next: AuthUser) => {
    setUser(next);
    void writeCachedUser(next);
  }, []);

  const isSuperuser = Boolean(access?.superuser || access?.is_superuser);

  const can = React.useCallback(
    (permission: string) => {
      if (isSuperuser) return true;
      if (!access) return false;
      return Object.prototype.hasOwnProperty.call(
        access.permissions ?? {},
        permission,
      );
    },
    [access, isSuperuser],
  );

  const canAny = React.useCallback(
    (...permissions: string[]) => permissions.some((key) => can(key)),
    [can],
  );

  const hasScope = React.useCallback(
    (permission: string, scope: ScopeType) => {
      if (isSuperuser) return true;
      const grants = access?.permissions?.[permission];
      if (!grants) return false;
      return grants.some((grant) => grant.scope === scope);
    },
    [access, isSuperuser],
  );

  const value = React.useMemo<SessionContextValue>(
    () => ({
      status,
      user,
      access,
      accessDenied,
      accessError,
      isSuperuser,
      can,
      canAny,
      hasScope,
      login,
      logout,
      refreshAccess,
      refreshUser,
      updateUser,
    }),
    [
      status,
      user,
      access,
      accessDenied,
      accessError,
      isSuperuser,
      can,
      canAny,
      hasScope,
      login,
      logout,
      refreshAccess,
      refreshUser,
      updateUser,
    ],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = React.useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return context;
}

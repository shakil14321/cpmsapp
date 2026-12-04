import { useSession } from '@/features/auth/session';
import type { ScopeType } from '@/lib/api/types';

/**
 * Permission checks for the current session.
 *
 * Usage:
 *   const { can, canAny } = useAccess();
 *   if (canAny('orders.view_order', 'reports.view_reports')) { … }
 *
 * Gating by permission keys (never by role names) keeps the UI correct under
 * dynamic RBAC. These checks are a usability affordance only — the backend
 * re-verifies every request.
 */
export function useAccess() {
  const { can, canAny, hasScope, isSuperuser, accessDenied, status } =
    useSession();

  return {
    /** True when the session resolves at least this permission. */
    can: (permission: string): boolean => can(permission),
    /** True when any of the listed permissions is granted. */
    canAny: (...permissions: string[]): boolean => canAny(...permissions),
    /** True when the permission is granted with a specific data scope. */
    hasScope: (permission: string, scope: ScopeType): boolean =>
      hasScope(permission, scope),
    isSuperuser,
    accessDenied,
    status,
  };
}

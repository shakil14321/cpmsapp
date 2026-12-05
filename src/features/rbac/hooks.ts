import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { permissionsApi, rolesApi, userAccessApi } from './api';
import type { ScopeRestrictionInput } from './types';

export const rbacKeys = {
  roles: ['rbac', 'roles'] as const,
  permissions: ['rbac', 'permissions'] as const,
  /** Prefix covering every per-user cache entry below. */
  user: (userId: string) => ['rbac', 'user', userId] as const,
  userRoles: (userId: string, includeRevoked: boolean) =>
    ['rbac', 'user', userId, 'roles', includeRevoked] as const,
  userRestrictions: (userId: string) =>
    ['rbac', 'user', userId, 'restrictions'] as const,
  userEffective: (userId: string) =>
    ['rbac', 'user', userId, 'effective'] as const,
};

/**
 * Invalidate everything a grant change can affect.
 *
 * A role change moves effective access, the restriction list and the role codes
 * embedded in the employee detail — the caller additionally refreshes the
 * session snapshot when the target is the signed-in account.
 */
function useInvalidateUserAccess(userId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: rbacKeys.user(userId) });
    void queryClient.invalidateQueries({ queryKey: rbacKeys.roles });
    void queryClient.invalidateQueries({ queryKey: ['employees', 'detail', userId] });
  };
}

/* -------------------------------------------------------------------------- */
/* Read                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Active roles available for assignment.
 *
 * `enabled` exists because assigning roles does not imply being allowed to list
 * them: reading the catalogue needs `roles.view_roles`, a separate permission.
 * Callers hide the assignment control rather than firing a request that 403s.
 */
export function useAssignableRoles(enabled: boolean) {
  return useQuery({
    queryKey: [...rbacKeys.roles, 'assignable'] as const,
    queryFn: () =>
      rolesApi.list({ page_size: 200, is_active: true, ordering: 'name' }),
    enabled,
    select: (data) => data.results,
    staleTime: 60_000,
  });
}

/**
 * Role assignments, including revoked history on request.
 *
 * `enabled` keeps callers that lack `users.manage_users` from firing a request
 * that can only answer 403; the section renders an explanation instead.
 */
export function useUserRoles(
  userId: string,
  includeRevoked: boolean,
  enabled = true,
) {
  return useQuery({
    queryKey: rbacKeys.userRoles(userId, includeRevoked),
    queryFn: () => userAccessApi.roles(userId, includeRevoked),
    enabled: Boolean(userId) && enabled,
  });
}

/** Personal scope restrictions (`scopes.manage_user_restrictions`). */
export function useUserRestrictions(userId: string, enabled = true) {
  return useQuery({
    queryKey: rbacKeys.userRestrictions(userId),
    queryFn: () => userAccessApi.restrictions(userId),
    enabled: Boolean(userId) && enabled,
  });
}

/**
 * The backend lets any account read its *own* snapshot and requires
 * `users.view_effective_permissions` for somebody else's, so callers pass
 * `enabled` rather than issuing a request they know will 403.
 */
export function useUserEffectiveAccess(userId: string, enabled = true) {
  return useQuery({
    queryKey: rbacKeys.userEffective(userId),
    queryFn: () => userAccessApi.effectivePermissions(userId),
    enabled: Boolean(userId) && enabled,
  });
}

/** Permission catalogue for the restriction picker (`permissions.view_permissions`). */
export function usePermissionCatalogue(enabled: boolean) {
  return useQuery({
    queryKey: [...rbacKeys.permissions, 'catalogue'] as const,
    queryFn: () => permissionsApi.list({ page_size: 200, ordering: 'module' }),
    enabled,
    select: (data) => data.results,
    staleTime: 60_000,
  });
}

/* -------------------------------------------------------------------------- */
/* Mutations                                                                  */
/* -------------------------------------------------------------------------- */

export function useAssignRole(userId: string) {
  const invalidate = useInvalidateUserAccess(userId);
  return useMutation({
    mutationFn: (roleId: string) => userAccessApi.assignRole(userId, roleId),
    onSuccess: invalidate,
  });
}

export function useRevokeRole(userId: string) {
  const invalidate = useInvalidateUserAccess(userId);
  return useMutation({
    mutationFn: (assignmentId: string) =>
      userAccessApi.revokeRole(userId, assignmentId),
    onSuccess: invalidate,
  });
}

export function useSetRestriction(userId: string) {
  const invalidate = useInvalidateUserAccess(userId);
  return useMutation({
    mutationFn: (input: ScopeRestrictionInput) =>
      userAccessApi.setRestriction(userId, input),
    onSuccess: invalidate,
  });
}

export function useRemoveRestriction(userId: string) {
  const invalidate = useInvalidateUserAccess(userId);
  return useMutation({
    mutationFn: (permissionKey: string) =>
      userAccessApi.removeRestriction(userId, permissionKey),
    onSuccess: invalidate,
  });
}

export function useSetSuperuser(userId: string) {
  const invalidate = useInvalidateUserAccess(userId);
  return useMutation({
    mutationFn: (enabled: boolean) => userAccessApi.setSuperuser(userId, enabled),
    onSuccess: invalidate,
  });
}

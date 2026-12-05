/**
 * RBAC endpoints used by the access workspace.
 *
 * Permission rules verified in `apps/rbac/views.py`:
 *  - `GET/POST/DELETE /rbac/users/{id}/roles/` → `users.manage_users`
 *  - `GET/PUT/DELETE /rbac/users/{id}/scope-restrictions/` →
 *    `scopes.manage_user_restrictions`
 *  - `GET /rbac/users/{id}/effective-permissions/` → your own snapshot always;
 *    somebody else's requires `users.view_effective_permissions`
 *  - `POST /rbac/users/{id}/superuser/` → `system.manage_superusers` *and* an
 *    actor that is actually a superuser
 *  - `GET /rbac/roles/` → `roles.view_roles`, `GET /rbac/permissions/` →
 *    `permissions.view_permissions`
 */
import type { EffectivePermissions } from '@/features/auth/types';
import { del, get, post, put, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';

import type {
  Permission,
  RoleRef,
  ScopeRestriction,
  ScopeRestrictionInput,
  SuperuserToggleResult,
  UserRoleAssignment,
} from './types';

export interface RoleListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  is_active?: boolean;
}

export const rolesApi = {
  list: (params: RoleListParams = {}) =>
    get<Paginated<RoleRef>>('/rbac/roles/', pruneParams({ ...params })),
};

export interface PermissionListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  module?: string;
  is_active?: boolean;
}

export const permissionsApi = {
  list: (params: PermissionListParams = {}) =>
    get<Paginated<Permission>>('/rbac/permissions/', pruneParams({ ...params })),
};

export const userAccessApi = {
  /** Plain array (no pagination); `include_revoked` keeps assignment history. */
  roles: (userId: string, includeRevoked = false) =>
    get<UserRoleAssignment[]>(
      `/rbac/users/${userId}/roles/`,
      pruneParams({ include_revoked: includeRevoked ? 'true' : undefined }),
    ),

  assignRole: (userId: string, roleId: string) =>
    post<UserRoleAssignment>(`/rbac/users/${userId}/roles/`, { role: roleId }),

  revokeRole: (userId: string, assignmentId: string) =>
    del<void>(`/rbac/users/${userId}/roles/${assignmentId}/`),

  effectivePermissions: (userId: string) =>
    get<EffectivePermissions>(`/rbac/users/${userId}/effective-permissions/`),

  restrictions: (userId: string) =>
    get<ScopeRestriction[]>(`/rbac/users/${userId}/scope-restrictions/`),

  /** Upsert: the backend keys on (user, permission), so this replaces. */
  setRestriction: (userId: string, input: ScopeRestrictionInput) =>
    put<ScopeRestriction>(
      `/rbac/users/${userId}/scope-restrictions/`,
      input,
    ),

  /** The permission key travels in the DELETE body, not the path. */
  removeRestriction: (userId: string, permissionKey: string) =>
    del<void>(`/rbac/users/${userId}/scope-restrictions/`, {
      data: { permission: permissionKey },
    }),

  setSuperuser: (userId: string, enabled: boolean) =>
    post<SuperuserToggleResult>(`/rbac/users/${userId}/superuser/`, { enabled }),
};

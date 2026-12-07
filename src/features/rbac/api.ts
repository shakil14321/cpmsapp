/**
 * RBAC endpoints used by the administration workspace.
 *
 * Permission rules verified in `apps/rbac/views.py`:
 *  - roles: read `roles.view_roles`, write `roles.manage_roles`
 *  - permissions: read `permissions.view_permissions`, write `permissions.manage_permissions`
 *  - departments: read `departments.view_departments`, write
 *    `departments.manage_departments`, membership changes
 *    `departments.manage_members`
 *  - user roles `users.manage_users`, restrictions
 *    `scopes.manage_user_restrictions`
 *  - effective permissions: self always, others `users.view_effective_permissions`
 *  - superuser: `system.manage_superusers` *and* a superuser actor
 */
import type { EffectivePermissions } from '@/features/auth/types';
import { del, get, patch, post, put, pruneParams } from '@/lib/api/client';
import type { Paginated } from '@/lib/api/types';
import type { AuditLog } from '@/features/audit/types';

import type {
  Department,
  DepartmentInput,
  DepartmentMembership,
  Permission,
  PermissionInput,
  Role,
  RoleAssignedUser,
  RoleInput,
  RolePermissionGrant,
  RolePermissionInput,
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
  is_system?: boolean;
}

export const rolesApi = {
  list: (params: RoleListParams = {}) =>
    get<Paginated<Role>>('/rbac/roles/', pruneParams({ ...params })),
  get: (id: string) => get<Role>(`/rbac/roles/${id}/`),
  create: (input: RoleInput) => post<Role>('/rbac/roles/', input),
  update: (id: string, input: Partial<RoleInput>) =>
    patch<Role>(`/rbac/roles/${id}/`, input),
  remove: (id: string) => del<void>(`/rbac/roles/${id}/`),
  activate: (id: string) => post<Role>(`/rbac/roles/${id}/activate/`),
  deactivate: (id: string) => post<Role>(`/rbac/roles/${id}/deactivate/`),

  /** GET returns the current grants; PUT replaces the whole set. */
  permissions: (id: string) =>
    get<RolePermissionGrant[]>(`/rbac/roles/${id}/permissions/`),
  setPermissions: (id: string, permissions: RolePermissionInput[]) =>
    put<RolePermissionGrant[]>(`/rbac/roles/${id}/permissions/`, { permissions }),

  /** Active user assignments for this role. */
  users: (id: string) => get<RoleAssignedUser[]>(`/rbac/roles/${id}/users/`),

  /** Audit events for this role (max 200, newest first). */
  history: (id: string) => get<AuditLog[]>(`/rbac/roles/${id}/history/`),
};

export interface PermissionListParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordering?: string;
  module?: string;
  is_active?: boolean;
  is_system?: boolean;
}

export const permissionsApi = {
  list: (params: PermissionListParams = {}) =>
    get<Paginated<Permission>>('/rbac/permissions/', pruneParams({ ...params })),
  get: (id: string) => get<Permission>(`/rbac/permissions/${id}/`),
  create: (input: PermissionInput) => post<Permission>('/rbac/permissions/', input),
  update: (id: string, input: Partial<PermissionInput>) =>
    patch<Permission>(`/rbac/permissions/${id}/`, input),
  remove: (id: string) => del<void>(`/rbac/permissions/${id}/`),
  activate: (id: string) => post<Permission>(`/rbac/permissions/${id}/activate/`),
  deactivate: (id: string) =>
    post<Permission>(`/rbac/permissions/${id}/deactivate/`),
};

export interface DepartmentListParams {
  page?: number;
  page_size?: number;
  search?: string;
  is_active?: boolean;
  is_production?: boolean;
}

export const departmentsApi = {
  list: (params: DepartmentListParams = {}) =>
    get<Paginated<Department>>('/rbac/departments/', pruneParams({ ...params })),
  get: (id: string) => get<Department>(`/rbac/departments/${id}/`),
  create: (input: DepartmentInput) =>
    post<Department>('/rbac/departments/', input),
  update: (id: string, input: Partial<DepartmentInput>) =>
    patch<Department>(`/rbac/departments/${id}/`, input),
  remove: (id: string) => del<void>(`/rbac/departments/${id}/`),

  /** Members are a plain array (no pagination). */
  members: (id: string, includeEnded = false) =>
    get<DepartmentMembership[]>(
      `/rbac/departments/${id}/members/`,
      pruneParams({ include_ended: includeEnded ? 'true' : undefined }),
    ),
  addMember: (id: string, userId: string, isPrimary = false) =>
    post<DepartmentMembership>(`/rbac/departments/${id}/members/`, {
      user: userId,
      is_primary: isPrimary,
    }),
  endMembership: (id: string, membershipId: string) =>
    del<void>(`/rbac/departments/${id}/members/${membershipId}/`),
  setPrimary: (id: string, membershipId: string) =>
    post<DepartmentMembership>(
      `/rbac/departments/${id}/members/${membershipId}/primary/`,
    ),
};

export const userAccessApi = {
  /** Plain array; `include_revoked` keeps assignment history. */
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

/** Active roles for an assignee picker (narrower than the full role list). */
export const assignableRolesApi = {
  list: () =>
    get<Paginated<Role>>('/rbac/roles/', {
      page_size: 200,
      is_active: true,
      ordering: 'name',
    }),
};

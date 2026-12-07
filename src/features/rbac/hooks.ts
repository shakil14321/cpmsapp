import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { employeesApi } from '@/features/employees/api';
import type { Employee } from '@/features/employees/types';
import type { ScopeType } from '@/lib/api/types';

import {
  departmentsApi,
  permissionsApi,
  rolesApi,
  userAccessApi,
  type DepartmentListParams,
  type PermissionListParams,
  type RoleListParams,
} from './api';
import type {
  DepartmentInput,
  PermissionInput,
  RoleInput,
  RolePermissionInput,
  ScopeRestrictionInput,
} from './types';

export const rbacKeys = {
  roles: ['rbac', 'roles'] as const,
  roleList: (params: RoleListParams) => ['rbac', 'roles', params] as const,
  role: (id: string) => ['rbac', 'role', id] as const,
  rolePermissions: (id: string) => ['rbac', 'role', id, 'permissions'] as const,
  roleHistory: (id: string) => ['rbac', 'role', id, 'history'] as const,
  roleUsers: (id: string) => ['rbac', 'role', id, 'users'] as const,
  permissions: ['rbac', 'permissions'] as const,
  permissionList: (params: PermissionListParams) =>
    ['rbac', 'permissions', params] as const,
  departments: ['rbac', 'departments'] as const,
  departmentList: (params: DepartmentListParams) =>
    ['rbac', 'departments', params] as const,
  department: (id: string) => ['rbac', 'department', id] as const,
  members: (id: string, includeEnded: boolean) =>
    ['rbac', 'department', id, 'members', includeEnded] as const,
  /** Prefix covering every per-user cache entry below. */
  user: (userId: string) => ['rbac', 'user', userId] as const,
  userRoles: (userId: string, includeRevoked: boolean) =>
    ['rbac', 'user', userId, 'roles', includeRevoked] as const,
  userRestrictions: (userId: string) =>
    ['rbac', 'user', userId, 'restrictions'] as const,
  userEffective: (userId: string) =>
    ['rbac', 'user', userId, 'effective'] as const,
};

function useInvalidateRbac() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['rbac'] });
    void queryClient.invalidateQueries({ queryKey: ['audit'] });
    void queryClient.invalidateQueries({ queryKey: ['employees'] });
  };
}

/**
 * Invalidate everything a grant change can affect.
 * A role change moves effective access, the restriction list and the role codes
 * embedded in the employee detail.
 */
function useInvalidateUserAccess(userId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: rbacKeys.user(userId) });
    void queryClient.invalidateQueries({ queryKey: ['rbac'] });
    void queryClient.invalidateQueries({ queryKey: ['employees'] });
    void queryClient.invalidateQueries({ queryKey: ['audit'] });
  };
}

/* -------------------------------------------------------------------------- */
/* Roles                                                                      */
/* -------------------------------------------------------------------------- */

export function useRoles(params: RoleListParams) {
  return useQuery({
    queryKey: rbacKeys.roleList(params),
    queryFn: () => rolesApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useRole(id: string | undefined) {
  return useQuery({
    queryKey: rbacKeys.role(id ?? ''),
    queryFn: () => rolesApi.get(id as string),
    enabled: Boolean(id),
  });
}

export function useRolePermissions(id: string | undefined) {
  return useQuery({
    queryKey: rbacKeys.rolePermissions(id ?? ''),
    queryFn: () => rolesApi.permissions(id as string),
    enabled: Boolean(id),
  });
}

export function useRoleHistory(id: string | undefined) {
  return useQuery({
    queryKey: rbacKeys.roleHistory(id ?? ''),
    queryFn: () => rolesApi.history(id as string),
    enabled: Boolean(id),
  });
}

export function useRoleUsers(id: string | undefined) {
  return useQuery({
    queryKey: rbacKeys.roleUsers(id ?? ''),
    queryFn: () => rolesApi.users(id as string),
    enabled: Boolean(id),
  });
}

/**
 * Active roles available for assignment.
 *
 * `enabled` exists because assigning roles does not imply being allowed to list
 * them: reading the catalogue needs `roles.view_roles`.
 */
export function useAssignableRoles(enabled: boolean) {
  return useQuery({
    queryKey: [...rbacKeys.roles, 'assignable'] as const,
    queryFn: () => rolesApi.list({ page_size: 200, is_active: true, ordering: 'name' }),
    enabled,
    select: (data) => data.results,
    staleTime: 60_000,
  });
}

export function useCreateRole() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (input: RoleInput) => rolesApi.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateRole(id: string) {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (input: Partial<RoleInput>) => rolesApi.update(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteRole() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (id: string) => rolesApi.remove(id),
    onSuccess: invalidate,
  });
}

export function useSetRoleActive() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      active ? rolesApi.activate(id) : rolesApi.deactivate(id),
    onSuccess: invalidate,
  });
}

export function useSetRolePermissions(id: string) {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (permissions: RolePermissionInput[]) =>
      rolesApi.setPermissions(id, permissions),
    onSuccess: invalidate,
  });
}

/* -------------------------------------------------------------------------- */
/* Permissions                                                                */
/* -------------------------------------------------------------------------- */

export function usePermissions(params: PermissionListParams) {
  return useQuery({
    queryKey: rbacKeys.permissionList(params),
    queryFn: () => permissionsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

/** Full catalogue for pickers and the role editor. */
export function usePermissionCatalogue(enabled = true) {
  return useQuery({
    queryKey: [...rbacKeys.permissions, 'catalogue'] as const,
    queryFn: () => permissionsApi.list({ page_size: 200, ordering: 'module' }),
    enabled,
    select: (data) => data.results,
    staleTime: 60_000,
  });
}

export function useCreatePermission() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (input: PermissionInput) => permissionsApi.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdatePermission() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<PermissionInput> }) =>
      permissionsApi.update(id, input),
    onSuccess: invalidate,
  });
}

export function useSetPermissionActive() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      active ? permissionsApi.activate(id) : permissionsApi.deactivate(id),
    onSuccess: invalidate,
  });
}

/* -------------------------------------------------------------------------- */
/* Departments                                                                */
/* -------------------------------------------------------------------------- */

export function useDepartments(params: DepartmentListParams) {
  return useQuery({
    queryKey: rbacKeys.departmentList(params),
    queryFn: () => departmentsApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useDepartment(id: string | undefined) {
  return useQuery({
    queryKey: rbacKeys.department(id ?? ''),
    queryFn: () => departmentsApi.get(id as string),
    enabled: Boolean(id),
  });
}

export function useDepartmentMembers(id: string | undefined, includeEnded = false) {
  return useQuery({
    queryKey: rbacKeys.members(id ?? '', includeEnded),
    queryFn: () => departmentsApi.members(id as string, includeEnded),
    enabled: Boolean(id),
  });
}

export function useCreateDepartment() {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (input: DepartmentInput) => departmentsApi.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateDepartment(id: string) {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (input: Partial<DepartmentInput>) =>
      departmentsApi.update(id, input),
    onSuccess: invalidate,
  });
}

export function useAddDepartmentMember(id: string) {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: ({ userId, isPrimary }: { userId: string; isPrimary: boolean }) =>
      departmentsApi.addMember(id, userId, isPrimary),
    onSuccess: invalidate,
  });
}

export function useEndMembership(id: string) {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (membershipId: string) =>
      departmentsApi.endMembership(id, membershipId),
    onSuccess: invalidate,
  });
}

export function useSetPrimaryMembership(id: string) {
  const invalidate = useInvalidateRbac();
  return useMutation({
    mutationFn: (membershipId: string) =>
      departmentsApi.setPrimary(id, membershipId),
    onSuccess: invalidate,
  });
}

/* -------------------------------------------------------------------------- */
/* User access                                                                */
/* -------------------------------------------------------------------------- */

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
 * `users.view_effective_permissions` for somebody else's.
 */
export function useUserEffectiveAccess(userId: string, enabled = true) {
  return useQuery({
    queryKey: rbacKeys.userEffective(userId),
    queryFn: () => userAccessApi.effectivePermissions(userId),
    enabled: Boolean(userId) && enabled,
  });
}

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

/** Active employees for department-membership and role-assignment pickers. */
export function useEmployeeDirectory(enabled = true) {
  return useQuery({
    queryKey: ['employees', 'directory'],
    queryFn: () => employeesApi.list({ page_size: 200, ordering: 'employee_code' }),
    enabled,
    select: (data): Employee[] => data.results.filter((employee) => employee.is_active),
    staleTime: 60_000,
  });
}

export type { ScopeType };

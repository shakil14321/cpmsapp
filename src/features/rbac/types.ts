/**
 * RBAC contracts — mirrors of `apps/rbac/serializers.py`.
 *
 * Authorization is always server-derived; these shapes only describe what the
 * administration screens read and send back.
 */
import type { ScopeType } from '@/lib/api/types';

/** `PermissionRefSerializer` — embedded in grants and restrictions. */
export interface PermissionRef {
  id: string;
  key: string;
  name: string;
  module: string;
  action: string;
  supported_scopes: ScopeType[];
}

/** `PermissionSerializer` — a catalogue entry. */
export interface Permission extends PermissionRef {
  description: string;
  is_active: boolean;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

/** `RolePermissionReadSerializer` — one grant with its scope. */
export interface RolePermissionGrant {
  permission: PermissionRef;
  scope: ScopeType;
  options: Record<string, unknown>;
}

/** `RoleSerializer`. */
export interface Role {
  id: string;
  code: string;
  name: string;
  description: string;
  is_active: boolean;
  is_system: boolean;
  permissions: RolePermissionGrant[];
  assigned_user_count: number;
  created_at: string;
  updated_at: string;
}

/** `RoleRefSerializer` — embedded in an assignment. */
export interface RoleRef {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
  is_system: boolean;
}

/** `UserRoleSerializer` — one assignment, including revoked history. */
export interface UserRoleAssignment {
  id: string;
  role: RoleRef;
  assigned_by_label: string;
  created_at: string;
  revoked_at: string | null;
}

/** One active assignment flattened by `GET /rbac/roles/{id}/users/`. */
export interface RoleAssignedUser {
  id: string;
  user_id: string;
  user_label: string;
  user_email: string;
  employee_code: string;
  user_is_active: boolean;
  assigned_by_label: string;
  created_at: string;
}

/** `DepartmentSerializer`. */
export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  is_production: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** `DepartmentMembershipSerializer`. */
export interface DepartmentMembership {
  id: string;
  user_id: string;
  user_label: string;
  department: Department;
  is_primary: boolean;
  created_at: string;
  ended_at: string | null;
}

/** `UserScopeRestrictionSerializer` — a restrict-only override for one user. */
export interface ScopeRestriction {
  id: string;
  permission: PermissionRef;
  permission_key: string;
  scope: ScopeType;
  options: Record<string, unknown>;
  created_at: string;
}

/** Input for `PUT /rbac/users/{id}/scope-restrictions/`. */
export interface ScopeRestrictionInput {
  /** Permission *key*, not id — resolved server-side. */
  permission: string;
  scope: ScopeType;
  options?: Record<string, unknown>;
}

/** `POST /rbac/users/{id}/superuser/` response. */
export interface SuperuserToggleResult {
  id: string;
  is_superuser: boolean;
  is_staff: boolean;
}

/** Input for `PUT /rbac/roles/{id}/permissions/` (full replacement). */
export interface RolePermissionInput {
  /** Permission key, not id. */
  permission: string;
  scope: ScopeType;
  options?: Record<string, unknown>;
}

export interface RoleInput {
  code?: string;
  name: string;
  description?: string;
}

export interface PermissionInput {
  key?: string;
  name: string;
  description?: string;
  supported_scopes?: ScopeType[];
}

export interface DepartmentInput {
  code?: string;
  name: string;
  description?: string;
  is_production?: boolean;
  is_active?: boolean;
}

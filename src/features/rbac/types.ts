/**
 * RBAC contracts — mirrors of the serializers in `apps/rbac/serializers.py`.
 *
 * Only the shapes the access workspace needs are modelled. Role and permission
 * CRUD (the permission-matrix editor) is out of scope for this phase.
 */
import type { ScopeType } from '@/lib/api/types';

/** `PermissionRefSerializer` — embedded in restrictions and catalogues. */
export interface PermissionRef {
  id: string;
  key: string;
  name: string;
  module: string;
  action: string;
  supported_scopes: ScopeType[];
}

/** `PermissionSerializer` — a catalogue entry the restriction editor reads. */
export interface Permission extends PermissionRef {
  description: string;
  is_active: boolean;
  is_system: boolean;
}

/** `RoleRefSerializer` — embedded in a role assignment. */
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
  /** Permission *key*, not id — resolved server-side with `get_object_or_404`. */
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

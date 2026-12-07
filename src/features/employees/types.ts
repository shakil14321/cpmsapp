/**
 * Employee payload used to populate the order assignee pickers.
 *
 * Mirrors `apps.accounts.serializers.UserSerializer`. Business roles and
 * departments come exclusively from Dynamic RBAC; `role` is a deprecated,
 * read-only compatibility value and is never used for authorization.
 */
export interface Employee {
  id: string;
  username: string;
  full_name: string;
  employee_code: string;
  role: string | null;
  role_display: string | null;
  roles: string[];
  departments: string[];
  email: string;
  email_verified_at: string | null;
  is_active: boolean;
  date_joined: string;
}

/** Input for `POST /employees/` — roles are Dynamic Role ids. */
export interface EmployeeCreateInput {
  username: string;
  password: string;
  full_name: string;
  employee_code: string;
  roles: string[];
  email?: string;
  is_active?: boolean;
}

/** Input for `PATCH /employees/{id}/` — never the password or account status. */
export interface EmployeeUpdateInput {
  full_name?: string;
  employee_code?: string;
  /** When provided, replaces the active role assignments. */
  roles?: string[];
  email?: string;
}

/**
 * Deactivation response.
 *
 * The backend adds `active_orders` (and an explanatory `detail`) when the
 * employee still holds current order assignments that must be reassigned.
 */
export interface EmployeeDeactivationResult extends Employee {
  active_orders?: number;
  detail?: string;
}

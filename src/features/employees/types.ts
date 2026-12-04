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

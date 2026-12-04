/**
 * Mobile navigation model — mirror of `pms/frontend/src/app/navigation.ts`.
 *
 * Every entry declares the permission key(s) the backend enforces for that
 * screen, so the sidebar is generated from the user's *effective* access
 * rather than from a hardcoded role list. Backend permission keys are the
 * exact strings from `apps.rbac.constants.PERMISSION_CATALOGUE`.
 *
 * `available: false` marks destinations whose screens arrive in a later
 * phase; they render dimmed with a "Soon" tag instead of navigating to an
 * unmatched route.
 */

export interface NavItem {
  label: string;
  /** App route (Expo Router path). */
  to: string;
  /** Visible when the user holds any of these permissions; empty = everyone. */
  permissions: string[];
  /** False until the screen exists in this app (Phase 4+ items). */
  available: boolean;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_SECTIONS: NavSection[] = [
  {
    id: 'operations',
    label: 'Operations',
    items: [
      {
        // Every signed-in account gets a dashboard; the page itself decides
        // which widgets its permissions allow.
        label: 'Dashboard',
        to: '/',
        permissions: [],
        available: true,
      },
      {
        label: 'Orders',
        to: '/orders',
        permissions: ['orders.view_order'],
        available: true,
      },
      {
        label: 'Tasks',
        to: '/tasks',
        permissions: ['tasks.view_tasks'],
        available: false,
      },
      {
        label: 'My work',
        to: '/production',
        permissions: ['production.update_status'],
        available: true,
      },
      {
        label: 'Employees',
        to: '/employees',
        permissions: ['employees.view_employee'],
        available: false,
      },
    ],
  },
  {
    id: 'performance',
    label: 'Performance',
    items: [
      {
        label: 'Targets',
        to: '/targets',
        permissions: ['targets.view_targets'],
        available: false,
      },
      {
        label: 'Reports',
        to: '/reports',
        permissions: ['reports.view_reports'],
        available: true,
      },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      {
        label: 'Roles',
        to: '/admin/roles',
        permissions: ['roles.view_roles'],
        available: false,
      },
      {
        label: 'Permissions',
        to: '/admin/permissions',
        permissions: ['permissions.view_permissions'],
        available: false,
      },
      {
        label: 'Departments',
        to: '/admin/departments',
        permissions: ['departments.view_departments'],
        available: false,
      },
      {
        label: 'Invitations',
        to: '/admin/invitations',
        permissions: ['invitations.view_invitation'],
        available: false,
      },
      {
        label: 'Audit log',
        to: '/admin/audit',
        permissions: ['audit_logs.view_logs'],
        available: false,
      },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      {
        label: 'Settings',
        to: '/system/settings',
        permissions: ['system.manage_settings'],
        available: false,
      },
      {
        label: 'Email',
        to: '/system/email',
        permissions: ['system.manage_email_config'],
        available: false,
      },
    ],
  },
];

/** Account self-service entries shown under the sections. */
export const ACCOUNT_ITEMS: NavItem[] = [
  {
    label: 'Profile',
    to: '/profile',
    permissions: [],
    available: true,
  },
  {
    label: 'Change password',
    to: '/change-password',
    permissions: [],
    available: true,
  },
];

/** Longest matching route wins so `/orders/new` resolves to "Orders". */
export function findNavItemByPath(pathname: string): NavItem | null {
  const all = [
    ...NAV_SECTIONS.flatMap((section) => section.items),
    ...ACCOUNT_ITEMS,
  ];
  const matches = all.filter(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  if (matches.length === 0) return null;
  return matches.reduce((best, item) =>
    item.to.length > best.to.length ? item : best,
  );
}

/**
 * Mobile navigation model — mirror of `pms/frontend/src/app/navigation.ts`.
 *
 * One source of truth for:
 *  - the five primary destinations in the bottom tab bar;
 *  - the secondary destinations listed under More;
 *  - the permission key(s) the backend enforces for each screen.
 *
 * Ever permission key is the exact string from
 * `apps.rbac.constants.PERMISSION_CATALOGUE`; the menu is generated from the
 * session's *effective* access, never from role names. Hiding an entry is a
 * usability affordance only — the backend re-checks every request.
 *
 * An entry exists here only when its route exists in `src/app`. The route
 * integrity test proves that, so the client can never advertise a dead link
 * (the Phase 1 debt ledger for invitations / audit / system settings is gone;
 * those screens are not routed yet).
 */
import type { Href } from 'expo-router';

import type { NavIconName } from '@/components/navigation/icons';

export interface NavItem {
  label: string;
  /** App route (Expo Router path). */
  to: Href;
  /** Visible when the user holds any of these permissions; empty = everyone. */
  permissions: string[];
  /** Short supporting copy used by the More menu. */
  description?: string;
  icon: NavIconName;
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

/** Tab route file name inside `src/app/(tabs)` plus its bar presentation. */
export interface PrimaryTab {
  name: 'index' | 'orders' | 'production' | 'targets' | 'more';
  label: string;
  to: Href;
  icon: NavIconName;
  permissions: string[];
}

/**
 * Bottom navigation, in display order.
 *
 * Order is fixed so the bar never re-shuffles between users; destinations the
 * account cannot open are removed, not moved or disabled.
 */
export const PRIMARY_TABS: PrimaryTab[] = [
  {
    name: 'index',
    label: 'Home',
    to: '/',
    icon: 'home',
    permissions: [],
  },
  {
    name: 'orders',
    label: 'Orders',
    to: '/orders',
    icon: 'orders',
    permissions: ['orders.view_order'],
  },
  {
    name: 'production',
    label: 'My work',
    to: '/production',
    icon: 'work',
    permissions: ['production.update_status'],
  },
  {
    name: 'targets',
    label: 'Targets',
    to: '/targets',
    icon: 'targets',
    permissions: ['targets.view_targets'],
  },
  {
    name: 'more',
    label: 'More',
    to: '/more',
    icon: 'more',
    permissions: [],
  },
];

/** Secondary destinations shown under More, grouped by purpose. */
export const MORE_SECTIONS: NavSection[] = [
  {
    id: 'work',
    label: 'Work',
    items: [
      {
        label: 'Tasks',
        to: '/tasks',
        icon: 'tasks',
        description: 'Order batches and their progress',
        permissions: ['tasks.view_tasks'],
      },
      {
        label: 'Employees',
        to: '/employees',
        icon: 'employees',
        description: 'Employee records and profiles',
        permissions: ['employees.view_employee'],
      },
    ],
  },
  {
    id: 'insight',
    label: 'Insight',
    items: [
      {
        label: 'Reports',
        to: '/reports',
        icon: 'reports',
        description: 'Production figures and report screens',
        permissions: ['reports.view_reports', 'targets.view_targets'],
      },
      {
        label: 'Holidays',
        to: '/holidays',
        icon: 'targets',
        description: 'Holiday calendar and weekly off-day',
        permissions: ['holidays.view_holidays'],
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
        icon: 'roles',
        description: 'Roles and their permissions',
        permissions: ['roles.view_roles'],
      },
      {
        label: 'Permissions',
        to: '/admin/permissions',
        icon: 'permissions',
        description: 'Permission catalogue',
        permissions: ['permissions.view_permissions'],
      },
      {
        label: 'Departments',
        to: '/admin/departments',
        icon: 'departments',
        description: 'Production departments',
        permissions: ['departments.view_departments'],
      },
    ],
  },
];

/** Account self-service entries shown under More. Always available. */
export const ACCOUNT_ITEMS: NavItem[] = [
  {
    label: 'Profile',
    to: '/profile',
    icon: 'profile',
    description: 'Your details and account security',
    permissions: [],
  },
  {
    label: 'Change password',
    to: '/change-password',
    icon: 'password',
    description: 'Update the password for this account',
    permissions: [],
  },
];

type CanFn = (permission: string) => boolean;

/**
 * An entry with no declared permissions is open to every signed-in account.
 *
 * Written explicitly because `[].some(...)` is false — the reason the old
 * screens had to special-case "everyone" entries by hand.
 */
export function isVisible(
  item: Pick<NavItem, 'permissions'>,
  can: CanFn,
): boolean {
  return item.permissions.length === 0 || item.permissions.some(can);
}

/** Tabs the current account may open, in fixed display order. */
export function visibleTabs(can: CanFn): PrimaryTab[] {
  return PRIMARY_TABS.filter((tab) => isVisible(tab, can));
}

/**
 * More-menu sections with unpermitted entries removed.
 * Sections that end up empty are dropped rather than rendered as a heading
 * with nothing under it.
 */
export function visibleMoreSections(can: CanFn): NavSection[] {
  return MORE_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => isVisible(item, can)),
  })).filter((section) => section.items.length > 0);
}

/** Account entries (Profile, Change password) — never permission-filtered. */
export function visibleAccountItems(can: CanFn): NavItem[] {
  return ACCOUNT_ITEMS.filter((item) => isVisible(item, can));
}

/** Every destination the shell can reach, used for highlighting and tests. */
export function allNavItems(): NavItem[] {
  return [
    ...PRIMARY_TABS.map((tab) => ({
      label: tab.label,
      to: tab.to,
      icon: tab.icon,
      permissions: tab.permissions,
    })),
    ...MORE_SECTIONS.flatMap((section) => section.items),
    ...ACCOUNT_ITEMS,
  ];
}

/** Longest matching route wins so `/orders/new` resolves to "Orders". */
export function findNavItemByPath(pathname: string): NavItem | null {
  const matches = allNavItems().filter(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  if (matches.length === 0) return null;
  return matches.reduce((best, item) =>
    String(item.to).length > String(best.to).length ? item : best,
  );
}

import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from '@jest/globals';

import {
  ACCOUNT_ITEMS,
  allNavItems,
  findNavItemByPath,
  isVisible,
  MORE_SECTIONS,
  PRIMARY_TABS,
  visibleAccountItems,
  visibleMoreSections,
  visibleTabs,
} from '@/constants/navigation';

const APP_DIR = join(process.cwd(), 'src', 'app');

/** Fake permission checker over a fixed grant set. */
function canFrom(grants: string[]): (permission: string) => boolean {
  return (permission) => grants.includes(permission);
}

/** Candidate files for an Expo Router path, including the `(tabs)` group. */
function routeCandidates(route: string): string[] {
  const clean = route.replace(/^\/+|\/+$/g, '');
  const bases = clean ? [clean, `(tabs)/${clean}`] : ['(tabs)', ''];

  return bases.flatMap((base) =>
    base === ''
      ? []
      : [`${base}.tsx`, `${base}.ts`, `${base}/index.tsx`, `${base}/index.ts`],
  );
}

function routeExists(route: string): boolean {
  return routeCandidates(route).some((candidate) =>
    existsSync(join(APP_DIR, candidate)),
  );
}

describe('primary tabs', () => {
  it('is exactly the five agreed destinations, in a stable order', () => {
    expect(PRIMARY_TABS.map((tab) => tab.name)).toEqual([
      'index',
      'orders',
      'production',
      'targets',
      'more',
    ]);
    expect(PRIMARY_TABS.map((tab) => tab.label)).toEqual([
      'Home',
      'Orders',
      'My work',
      'Targets',
      'More',
    ]);
  });

  it('maps every tab to an existing route file in (tabs)', () => {
    for (const tab of PRIMARY_TABS) {
      const file = join(APP_DIR, '(tabs)', `${tab.name}.tsx`);
      expect({ tab: tab.name, exists: existsSync(file) }).toEqual({
        tab: tab.name,
        exists: true,
      });
    }
  });

  it('keeps Home and More open to every account', () => {
    const tabs = visibleTabs(canFrom([]));
    expect(tabs.map((tab) => tab.name)).toEqual(['index', 'more']);
  });

  it('removes unauthorized destinations without reordering the rest', () => {
    const tabs = visibleTabs(canFrom(['orders.view_order', 'targets.view_targets']));
    expect(tabs.map((tab) => tab.label)).toEqual(['Home', 'Orders', 'Targets', 'More']);
  });

  it('shows all five tabs to a superuser-equivalent grant set', () => {
    const grants = PRIMARY_TABS.flatMap((tab) => tab.permissions);
    expect(visibleTabs(canFrom(grants))).toHaveLength(5);
  });
});

describe('More menu', () => {
  it('treats an entry with no permissions as visible to everyone', () => {
    expect(isVisible({ permissions: [] }, canFrom([]))).toBe(true);
    expect(isVisible({ permissions: ['audit_logs.view_logs'] }, canFrom([]))).toBe(
      false,
    );
  });

  it('drops unpermitted rows and any section left empty', () => {
    const sections = visibleMoreSections(canFrom([]));
    expect(sections).toEqual([]);
  });

  it('shows administration only to accounts holding those permissions', () => {
    const sections = visibleMoreSections(canFrom(['roles.view_roles']));
    expect(sections.map((section) => section.label)).toEqual(['Administration']);
    expect(sections[0]?.items.map((item) => item.label)).toEqual(['Roles']);
  });

  it('keeps Profile and Change password available to every account', () => {
    expect(visibleAccountItems(canFrom([])).map((item) => item.label)).toEqual([
      'Profile',
      'Change password',
    ]);
  });
});

describe('route integrity', () => {
  const destinations = allNavItems();

  it('has no duplicate destinations', () => {
    const paths = destinations.map((item) => String(item.to));
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('only advertises destinations whose screens exist', () => {
    const missing = destinations
      .map((item) => String(item.to))
      .filter((route) => !routeExists(route))
      .sort();

    // No debt ledger: the shell cannot advertise a dead route.
    expect(missing).toEqual([]);
  });

  it('never lists a secondary destination that is already a tab', () => {
    const tabPaths = new Set(PRIMARY_TABS.map((tab) => String(tab.to)));
    const secondary = [
      ...MORE_SECTIONS.flatMap((section) => section.items),
      ...ACCOUNT_ITEMS,
    ];
    expect(secondary.filter((item) => tabPaths.has(String(item.to)))).toEqual([]);
  });

  it('highlights the longest matching route', () => {
    expect(findNavItemByPath('/')?.label).toBe('Home');
    expect(findNavItemByPath('/orders')?.label).toBe('Orders');
    expect(findNavItemByPath('/orders/new')?.label).toBe('Orders');
    expect(findNavItemByPath('/orders/42')?.label).toBe('Orders');
    expect(findNavItemByPath('/more')?.label).toBe('More');
    expect(findNavItemByPath('/tasks')?.label).toBe('Tasks');
    expect(findNavItemByPath('/tasks/42')?.label).toBe('Tasks');
    expect(findNavItemByPath('/admin/roles/abc')?.label).toBe('Roles');
    expect(findNavItemByPath('/profile')?.label).toBe('Profile');
    expect(findNavItemByPath('/unmapped/path')).toBeNull();
  });
});

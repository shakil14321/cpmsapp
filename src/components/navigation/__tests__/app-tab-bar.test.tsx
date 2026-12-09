import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppTabBar } from '@/components/navigation/app-tab-bar';
import { useSession } from '@/features/auth/session';

jest.mock('@/features/auth/session', () => ({
  useSession: jest.fn(),
}));

const mockSession = useSession as unknown as jest.Mock;

function grantAll() {
  mockSession.mockReturnValue({ can: () => true });
}

function buildProps(navigateToTab: jest.Mock) {
  return {
    state: {
      index: 0,
      routes: [
        { key: 'index-key', name: 'index' },
        { key: 'orders-key', name: 'orders' },
        { key: 'production-key', name: 'production' },
        { key: 'targets-key', name: 'targets' },
        { key: 'more-key', name: 'more' },
      ],
    },
    descriptors: {},
    emitter: {},
    navigateToTab,
    insets: { top: 0, right: 0, bottom: 34, left: 0 },
  } as unknown as BottomTabBarProps;
}

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, right: 0, bottom: 34, left: 0 },
};

function renderBar(navigateToTab: jest.Mock = jest.fn()) {
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <AppTabBar {...buildProps(navigateToTab)} />
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  mockSession.mockReset();
  grantAll();
});

describe('AppTabBar', () => {
  it('renders the five primary tabs and marks the focused one', async () => {
    await renderBar();

    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Orders' })).not.toBeSelected();
    expect(screen.getByRole('tab', { name: 'More' })).toBeOnTheScreen();
  });

  it('hides destinations the account cannot open', async () => {
    mockSession.mockReturnValue({
      can: (permission: string) => permission === 'orders.view_order',
    });
    await renderBar();

    expect(screen.queryByRole('tab', { name: 'My work' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Targets' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Orders' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'More' })).toBeOnTheScreen();
  });

  it('navigates by route key when a tab is pressed', async () => {
    const navigateToTab = jest.fn();
    await renderBar(navigateToTab);

    await fireEvent.press(screen.getByRole('tab', { name: 'Orders' }));

    expect(navigateToTab).toHaveBeenCalledWith('orders-key');
  });
});

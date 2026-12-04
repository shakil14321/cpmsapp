import { NativeTabs } from 'expo-router/native-tabs';
import { StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequireAuth } from '@/components/guards/require-auth';
import { Sidebar } from '@/components/layout/sidebar';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';

/**
 * Permission-filtered native tab bar.
 *
 * Tabs the account cannot use are `hidden` (removed from the bar, not
 * disabled). The shell waits for the effective-permissions snapshot before
 * rendering triggers, so permission loading can never remount the navigator
 * or flash tabs the user cannot open.
 */
export default function TabsLayout() {
  return (
    <RequireAuth>
      <TabsShell />
    </RequireAuth>
  );
}

function TabsShell() {
  const { access, accessDenied, accessError, canAny, refreshAccess } =
    useSession();

  // Snapshot still loading: render nothing rather than a bar whose tabs would
  // pop in (and remount triggers) a moment later.
  if (access === null && !accessDenied && !accessError) {
    return <LoadingView label="Loading permissions…" />;
  }

  // Non-403 failure (offline, 5xx): offer a retry instead of an endless spinner.
  if (accessError) {
    return (
      <StateView
        title="Couldn't load your permissions"
        description="Your permissions could not be fetched. Check your connection and try again."
      >
        <Button
          label="Retry"
          variant="secondary"
          onPress={() => void refreshAccess()}
          style={{ marginTop: Spacing.two, minWidth: 160 }}
        />
      </StateView>
    );
  }

  return (
    <View style={styles.root}>
      <NativeTabs>
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Label>Dashboard</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="square.grid.2x2" md="dashboard" />
        </NativeTabs.Trigger>

        <NativeTabs.Trigger
          name="production"
          hidden={!canAny('production.update_status')}
        >
          <NativeTabs.Trigger.Label>My work</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="hammer" md="construction" />
        </NativeTabs.Trigger>

        <NativeTabs.Trigger
          name="orders"
          hidden={!canAny('orders.view_order')}
        >
          <NativeTabs.Trigger.Label>Orders</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="clipboard" md="receipt_long" />
        </NativeTabs.Trigger>

        <NativeTabs.Trigger
          name="reports"
          hidden={!canAny('reports.view_reports')}
        >
          <NativeTabs.Trigger.Label>Reports</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf="chart.bar.xaxis" md="bar_chart" />
        </NativeTabs.Trigger>
      </NativeTabs>

      {/* Slide-over navigation, opened from any screen's header. */}
      <Sidebar />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

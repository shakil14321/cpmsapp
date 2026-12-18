import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequireAuth } from '@/components/guards/require-auth';
import { AppTabBar } from '@/components/navigation/app-tab-bar';
import { Button } from '@/components/ui/button';
import { PRIMARY_TABS } from '@/constants/navigation';
import { useSession } from '@/features/auth/session';
import { Space } from '@/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Signed-in shell: five permission-filtered tabs and no native header (each
 * screen owns its header, see `ScreenHeader`).
 *
 * The shell waits for the effective-permissions snapshot before rendering the
 * navigator, so the bar cannot pop tabs in a moment later and triggers are
 * never remounted. Unauthorized destinations are simply absent; the routes
 * remain registered and are guarded by `RequirePermission`.
 */
export default function TabsLayout() {
  return (
    <RequireAuth>
      <TabsShell />
    </RequireAuth>
  );
}

function TabsShell() {
  const { t } = useTranslation();
  const { access, accessDenied, accessError, refreshAccess } = useSession();
  const theme = useTheme();

  // Snapshot still loading: render nothing rather than a bar whose tabs would
  // appear a moment later.
  if (access === null && !accessDenied && !accessError) {
    return <LoadingView label={t('common:states.loadingPermissions')} />;
  }

  // Non-403 failure (offline, 5xx): offer a retry instead of an endless spinner.
  if (accessError) {
    return (
      <StateView
        title={t('common:errors.couldNotLoadPermissions')}
        description={t('common:errors.couldNotLoadPermissionsDescription')}
      >
        <Button
          label={t('common:actions.retry')}
          variant="secondary"
          onPress={() => void refreshAccess()}
          style={styles.retry}
        />
      </StateView>
    );
  }

  return (
    <View style={styles.root}>
      <Tabs
        tabBar={(props) => <AppTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: theme.colors.canvas },
        }}
      >
        {PRIMARY_TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{ title: t(tab.labelKey) }}
          />
        ))}
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  retry: {
    marginTop: Space[4],
    minWidth: 160,
  },
});

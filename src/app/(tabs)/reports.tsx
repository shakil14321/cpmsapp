import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';

function ReportsHome() {
  const { can } = useSession();
  const canViewTargets = can('targets.view_targets');

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Reports" />
      <ScrollView contentContainerStyle={styles.content}>
        {canViewTargets ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open production targets"
            onPress={() => router.push('/targets' as Href)}
            style={({ pressed }) => (pressed ? styles.pressed : undefined)}
          >
            <Card style={styles.card}>
              <ThemedText type="smallBold">Production targets</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Per-employee targets and the completion credits earned against
                them.
              </ThemedText>
            </Card>
          </Pressable>
        ) : null}

        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          Headline statistics are on the dashboard. Further report screens
          arrive in a later phase.
        </ThemedText>
      </ScrollView>
    </View>
  );
}

/**
 * Reports tab — entry point to the report screens built so far.
 *
 * The guard admits either permission: `reports.view_reports` for the dashboard
 * figures, `targets.view_targets` for the target list pushed from here.
 */
export default function ReportsTabScreen() {
  return (
    <RequirePermission
      permissions={['reports.view_reports', 'targets.view_targets']}
    >
      <ReportsHome />
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: Spacing.two,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.85,
  },
  note: {
    marginTop: Spacing.two,
  },
});

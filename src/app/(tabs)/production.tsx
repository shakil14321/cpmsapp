import { StyleSheet, View } from 'react-native';

import { StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Spacing } from '@/constants/theme';

/**
 * My work tab — assigned-order queue with status updates.
 * Placeholder until Phase 3 wires the orders API.
 */
export default function ProductionTabScreen() {
  return (
    <RequirePermission permissions={['production.update_status']}>
      <View style={styles.screen}>
        <ScreenHeader title="My work" subtitle="Assigned to you" />
        <StateView
          title="Your queue is coming"
          description="The assigned-order queue with one-tap status updates arrives in Phase 3."
        />
      </View>
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: Spacing.two,
  },
});

import { StyleSheet, View } from 'react-native';

import { StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Spacing } from '@/constants/theme';

/**
 * Orders tab — permission-scoped order list.
 * Placeholder until Phase 3 wires the orders API.
 */
export default function OrdersTabScreen() {
  return (
    <RequirePermission permissions={['orders.view_order']}>
      <View style={styles.screen}>
        <ScreenHeader title="Orders" />
        <StateView
          title="Order list"
          description="Searchable, filterable order browsing with images arrives in Phase 3."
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

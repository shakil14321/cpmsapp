import { StyleSheet, View } from 'react-native';

import { StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { Spacing } from '@/constants/theme';

/**
 * Reports tab — employee performance, production and targets reports.
 * Placeholder: the dashboard already shows the headline report widgets;
 * the dedicated report screens arrive in Phase 4.
 */
export default function ReportsTabScreen() {
  return (
    <RequirePermission permissions={['reports.view_reports']}>
      <View style={styles.screen}>
        <ScreenHeader title="Reports" />
        <StateView
          title="Detailed reports"
          description="Employee performance, production and target achievement screens arrive in a later phase. The dashboard already shows the headline statistics."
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

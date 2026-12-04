import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

/**
 * Placeholder landing screen for Phase 0.
 * Phase 1 replaces this with a session redirect (login vs. /(tabs)).
 */
export default function IndexScreen() {
  return (
    <ThemedView style={styles.container}>
      <View style={styles.badge}>
        <ThemedText type="subtitle">POMS Mobile</ThemedText>
      </View>
      <ThemedText style={styles.center} themeColor="textSecondary">
        Phase 0 — foundation ready.
      </ThemedText>
      <ThemedText style={styles.center} themeColor="textSecondary" type="small">
        API client, authentication and navigation arrive in Phase 1.
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  badge: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.five,
    marginBottom: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});

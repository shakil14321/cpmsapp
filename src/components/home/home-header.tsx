import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export type HomeHeaderProps = {
  /** Name of the app shown in the header. */
  appName?: string;
  /** Main welcome line. */
  greeting?: string;
  /** Supporting copy under the greeting. */
  message?: string;
};

/**
 * App header (logo + app name) followed by the welcome message.
 */
export function HomeHeader({
  appName = 'My First App',
  greeting = 'Welcome back 👋',
  message = 'Here is a quick tour of what this app can do.',
}: HomeHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <Image source={require('@/assets/images/icon.png')} style={styles.logo} />
        <View style={styles.brandText}>
          <ThemedText accessibilityRole="header" numberOfLines={1} style={styles.appName}>
            {appName}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            React Native · Expo
          </ThemedText>
        </View>
      </View>

      <View style={styles.welcome}>
        <ThemedText accessibilityRole="header" type="subtitle" style={styles.greeting}>
          {greeting}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.message}>
          {message}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  logo: {
    width: 52,
    height: 52,
    borderRadius: 16,
  },
  brandText: {
    flex: 1,
    gap: Spacing.half,
  },
  appName: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  welcome: {
    gap: Spacing.two,
  },
  greeting: {
    letterSpacing: -0.6,
  },
  message: {
    fontSize: 16,
    lineHeight: 24,
  },
});

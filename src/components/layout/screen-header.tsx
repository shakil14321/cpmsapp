import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useUiStore } from '@/store/use-ui-store';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Right-hand slot (e.g. a refresh button). */
  right?: ReactNode;
};

/**
 * Top bar for tab screens: hamburger (opens the sidebar), title and an
 * optional action. Applies the top safe-area inset itself because native tabs
 * only handle the bottom inset on Android.
 */
export function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const openSidebar = useUiStore((state) => state.openSidebar);
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + Spacing.two, backgroundColor: theme.background },
      ]}
    >
      <Pressable
        onPress={openSidebar}
        style={styles.iconButton}
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        hitSlop={8}
      >
        <View style={[styles.bar, { backgroundColor: theme.text }]} />
        <View style={[styles.bar, { backgroundColor: theme.text }]} />
        <View style={[styles.bar, { backgroundColor: theme.text }]} />
      </Pressable>

      <View style={styles.titles}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.25)',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  bar: {
    width: 18,
    height: 2,
    borderRadius: 1,
  },
  titles: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});

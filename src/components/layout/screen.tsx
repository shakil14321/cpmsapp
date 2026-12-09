import type { ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  ScreenHeader,
  type ScreenHeaderProps,
} from '@/components/layout/screen-header';
import { Space } from '@/theme';
import { useTheme } from '@/hooks/use-theme';

export type ScreenProps = ScreenHeaderProps & {
  children: ReactNode;
  /** Put the body in a ScrollView (default) or a plain flex container. */
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * Standard screen scaffold: canvas background, one header, content that ends
 * above the tab bar.
 *
 * The tab navigator lays the bar out in normal flow, so screens never need to
 * reserve the bottom inset themselves; only the breathing room is applied here.
 */
export function Screen({
  children,
  scroll = true,
  contentStyle,
  ...header
}: ScreenProps) {
  const theme = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.canvas }]}>
      <ScreenHeader {...header} />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, contentStyle]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  fill: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: Space[4],
    paddingBottom: Space[8],
    gap: Space[4],
  },
});

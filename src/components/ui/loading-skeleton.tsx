import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type LoadingSkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  /** Render N stacked bars with a consistent gap. */
  lines?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Neutral placeholder block.
 *
 * Intentionally static: a pulsing animation would need reduce-motion handling
 * and adds no information, while a layout-shaped block already prevents the
 * content jump a spinner causes.
 */
export function LoadingSkeleton({
  width = '100%',
  height = 12,
  radius = 8,
  lines = 1,
  style,
  testID,
}: LoadingSkeletonProps) {
  const theme = useTheme();

  if (lines > 1) {
    return (
      <View style={[styles.stack, style]} testID={testID} accessibilityLabel="Loading">
        {Array.from({ length: lines }, (_, index) => (
          <View
            key={index}
            style={[
              { width: index === lines - 1 ? '60%' : width, height, borderRadius: radius },
              { backgroundColor: theme.colors.surfaceAlt },
            ]}
          />
        ))}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityLabel="Loading"
      style={[
        { width, height, borderRadius: radius },
        { backgroundColor: theme.colors.surfaceAlt },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 8,
  },
});

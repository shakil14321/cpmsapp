import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type EmptyStateProps = {
  title: string;
  description?: string;
  /** Optional glyph; text carries the meaning, so this stays decorative. */
  icon?: ReactNode;
  /** Primary action (usually a Button). */
  action?: ReactNode;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Empty / no-match surface. Distinct copy is supplied by the caller. */
export function EmptyState({
  title,
  description,
  icon,
  action,
  compact = false,
  style,
}: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View
      style={[styles.container, compact && styles.compact, style]}
      accessibilityRole="summary"
    >
      {icon ? (
        <View
          style={[styles.iconWrap, { backgroundColor: theme.colors.surfaceAlt }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {icon}
        </View>
      ) : null}
      <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      {description ? (
        <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
          {description}
        </Text>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  compact: {
    paddingVertical: 20,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 600,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 360,
  },
  action: {
    marginTop: 8,
  },
});

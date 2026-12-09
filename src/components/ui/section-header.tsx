import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { TypeToken } from '@/theme/tokens';

export type SectionHeaderProps = {
  title: string;
  subtitle?: string;
  /** Right-hand action (text button, badge, count). */
  action?: ReactNode;
  level?: 'h1' | 'h2' | 'label';
  style?: StyleProp<ViewStyle>;
};

/** Section heading with an optional subtitle and trailing action. */
export function SectionHeader({
  title,
  subtitle,
  action,
  level = 'h2',
  style,
}: SectionHeaderProps) {
  const theme = useTheme();
  const type: TypeToken = theme.typography[level];

  return (
    <View style={[styles.row, style]}>
      <View style={styles.copy}>
        <Text
          accessibilityRole="header"
          style={[
            styles.title,
            {
              fontSize: type.fontSize,
              lineHeight: type.lineHeight,
              fontWeight: type.fontWeight,
              letterSpacing: type.letterSpacing,
              color: theme.colors.text,
            },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    // Colour and type are applied from tokens above.
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  action: {
    alignItems: 'flex-end',
  },
});

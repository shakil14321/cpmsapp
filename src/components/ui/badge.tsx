import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { Tone } from '@/theme/tokens';

export type BadgeProps = {
  label: string;
  tone?: Tone;
  size?: 'sm' | 'md';
  /** Optional leading dot; status is still conveyed by the text. */
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Status pill: tinted background + readable text, never colour alone. */
export function Badge({
  label,
  tone = 'neutral',
  size = 'sm',
  dot = false,
  style,
  testID,
}: BadgeProps) {
  const theme = useTheme();
  const tokens = theme.colors.tone[tone];

  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        size === 'md' && styles.badgeMd,
        { backgroundColor: tokens.bg, borderColor: tokens.border },
        style,
      ]}
    >
      {dot ? (
        <View style={[styles.dot, { backgroundColor: tokens.fg }]} />
      ) : null}
      <Text
        style={[
          styles.label,
          size === 'md' && styles.labelMd,
          { color: tokens.fg },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeMd: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 600,
  },
  labelMd: {
    fontSize: 13,
    lineHeight: 18,
  },
});

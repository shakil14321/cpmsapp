import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type ChipProps = {
  label: string;
  /** Selected chips use the brand lime with navy text. */
  selected?: boolean;
  /** Omit to render a non-interactive label chip. */
  onPress?: () => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Compact filter/selection chip. Read-only when `onPress` is omitted. */
export function Chip({
  label,
  selected = false,
  onPress,
  disabled = false,
  size = 'md',
  style,
  testID,
}: ChipProps) {
  const theme = useTheme();

  const colors = selected
    ? { backgroundColor: theme.colors.accent, textColor: theme.colors.onAccent, borderColor: theme.colors.accent }
    : {
        backgroundColor: theme.colors.surfaceAlt,
        textColor: theme.colors.textSecondary,
        borderColor: theme.colors.border,
      };

  const content = (
    <Text
      numberOfLines={1}
      style={[
        styles.label,
        size === 'sm' && styles.labelSm,
        { color: colors.textColor, fontWeight: selected ? 600 : 500 },
      ]}
    >
      {label}
    </Text>
  );

  const baseStyle = [
    styles.chip,
    size === 'sm' && styles.chipSm,
    {
      backgroundColor: colors.backgroundColor,
      borderColor: colors.borderColor,
    },
    style,
  ];

  if (!onPress) {
    return (
      <View testID={testID} style={baseStyle}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [...baseStyle, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipSm: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
  },
  labelSm: {
    fontSize: 12,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
});

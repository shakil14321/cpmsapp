import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { AppTheme } from '@/theme/tokens';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'ghost'
  | 'danger';

export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  /** Visible label. `children` wins when both are supplied. */
  label?: string;
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Stretch to the container width (forms, sticky footers). */
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

function palette(theme: AppTheme, variant: ButtonVariant) {
  const { colors } = theme;
  switch (variant) {
    case 'primary':
      return { backgroundColor: colors.primary, textColor: colors.onPrimary };
    case 'secondary':
      return {
        backgroundColor: colors.surfaceAlt,
        textColor: colors.text,
        borderColor: colors.border,
      };
    case 'accent':
      return { backgroundColor: colors.accent, textColor: colors.onAccent };
    case 'ghost':
      return { backgroundColor: 'transparent', textColor: colors.primary };
    case 'danger':
      return {
        backgroundColor: colors.dangerSolid,
        textColor: colors.onDangerSolid,
      };
  }
}

const SIZE_HEIGHT: Record<ButtonSize, number> = {
  sm: 40,
  md: 48,
  lg: 54,
};

/**
 * Shared app button.
 *
 * - `loading` blocks interaction, marks the control busy and shows a spinner.
 * - `disabled` keeps the control in the accessibility tree but inert.
 * - The label is rendered by the component; `children` is supported for the
 *   few call sites that compose their own content.
 */
export function Button({
  label,
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  style,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const isDisabled = Boolean(disabled) || loading;
  const tones = palette(theme, variant);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: tones.backgroundColor,
          minHeight: SIZE_HEIGHT[size],
          ...(tones.borderColor ? { borderWidth: 1, borderColor: tones.borderColor } : null),
        },
        fullWidth && styles.fullWidth,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={tones.textColor} />
      ) : children ? (
        children
      ) : (
        <Text
          style={[
            styles.label,
            { color: tones.textColor, fontSize: size === 'sm' ? 14 : 15 },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.5,
  },
  label: {
    fontWeight: 600,
  },
});

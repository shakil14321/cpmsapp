import { useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type BaseTextFieldProps = ComponentPropsWithRef<typeof TextInput>;

export type TextFieldProps = BaseTextFieldProps & {
  label: string;
  /** Validation / server message rendered under the input. */
  error?: string;
  /** Neutral helper copy rendered under the input when there is no error. */
  hint?: string;
  /** Marks the field as required for assistive technology. */
  required?: boolean;
  /** Right-hand accessory (e.g. the password visibility toggle). */
  trailing?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Labelled text input.
 *
 * Compatible with `react-hook-form`: pass either `Controller` field props or
 * `register(...)` output — `ref` flows through (React 19 treats `ref` as a
 * regular prop). The label doubles as the accessibility label unless one is
 * supplied explicitly.
 */
export function TextField({
  label,
  error,
  hint,
  required = false,
  trailing,
  containerStyle,
  style,
  editable = true,
  onFocus,
  onBlur,
  accessibilityLabel,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error
    ? theme.colors.tone.danger.fg
    : focused
      ? theme.colors.primary
      : theme.colors.borderInteractive;

  const inputStyle: TextStyle = {
    color: editable ? theme.colors.text : theme.colors.textTertiary,
    backgroundColor: theme.colors.surface,
  };

  return (
    <View style={[styles.container, containerStyle]}>
      <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
        {label}
        {required ? <Text style={{ color: theme.colors.tone.danger.fg }}> *</Text> : null}
      </Text>

      <View
        style={[
          styles.field,
          { borderColor, backgroundColor: theme.colors.surface },
          !editable && { backgroundColor: theme.colors.surfaceAlt },
        ]}
      >
        <TextInput
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityState={{ disabled: !editable }}
          aria-invalid={Boolean(error)}
          placeholderTextColor={theme.colors.textTertiary}
          editable={editable}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, inputStyle, style]}
          {...rest}
        />
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>

      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: theme.colors.tone.danger.fg }]}
        >
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.message, { color: theme.colors.textSecondary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 500,
  },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    minHeight: 46,
  },
  trailing: {
    paddingLeft: 8,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
  },
});

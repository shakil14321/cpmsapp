import type { ComponentPropsWithRef } from 'react';
import { StyleSheet, TextInput, View, type TextStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type BaseTextFieldProps = ComponentPropsWithRef<typeof TextInput>;

export type TextFieldProps = BaseTextFieldProps & {
  label: string;
  /** Validation / server message rendered under the input. */
  error?: string;
};

/**
 * Labelled text input. Compatible with `react-hook-form`: pass either
 * `Controller` field props or `register(...)` output — `ref` flows through
 * (React 19 treats `ref` as a regular prop).
 */
export function TextField({ label, error, style, ...rest }: TextFieldProps) {
  const theme = useTheme();

  const inputStyle: TextStyle = {
    borderColor: error ? '#DC2626' : theme.backgroundSelected,
    color: theme.text,
    backgroundColor: theme.backgroundElement,
  };

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[styles.input, inputStyle, style]}
        {...rest}
      />
      {error ? (
        <ThemedText type="small" style={styles.error}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  error: {
    color: '#DC2626',
  },
});

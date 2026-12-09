import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type CheckboxProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  error?: string;
  testID?: string;
};

/** Labelled checkbox row with a 48-pt minimum touch target. */
export function Checkbox({
  checked,
  onCheckedChange,
  label,
  description,
  disabled = false,
  error,
  testID,
}: CheckboxProps) {
  const theme = useTheme();

  return (
    <Pressable
      testID={testID}
      onPress={() => onCheckedChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityHint={description}
      accessibilityState={{ checked, disabled }}
      style={[styles.row, disabled && styles.disabled]}
    >
      <View
        style={[
          styles.box,
          {
            borderColor: checked ? theme.colors.primary : theme.colors.borderInteractive,
            backgroundColor: checked ? theme.colors.primary : 'transparent',
          },
          error ? { borderColor: theme.colors.tone.danger.fg } : null,
        ]}
      >
        {checked ? (
          <Text style={[styles.check, { color: theme.colors.onPrimary }]}>✓</Text>
        ) : null}
      </View>

      <View style={styles.copy}>
        <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
        {description ? (
          <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
            {description}
          </Text>
        ) : null}
        {error ? (
          <Text style={[styles.description, { color: theme.colors.tone.danger.fg }]}>
            {error}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 48,
    paddingVertical: 8,
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  check: {
    fontSize: 14,
    fontWeight: 700,
    lineHeight: 18,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: 500,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
  },
  disabled: {
    opacity: 0.5,
  },
});

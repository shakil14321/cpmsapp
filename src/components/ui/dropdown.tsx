import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { OptionSheet } from '@/components/ui/option-sheet';
import { useTheme } from '@/hooks/use-theme';

export interface DropdownOption {
  value: string;
  label: string;
}

export type DropdownProps = {
  label: string;
  options: readonly DropdownOption[];
  value: string | null | undefined;
  placeholder?: string;
  onChange: (next: string | null) => void;
  disabled?: boolean;
};

/**
 * Labelled single-select dropdown that opens a bottom-sheet option list.
 *
 * Shows the currently selected label (or `placeholder` when null). Tapping
 * the field opens an `OptionSheet` modal with all available options.
 */
export function Dropdown({
  label,
  options,
  value,
  placeholder = 'All',
  onChange,
  disabled = false,
}: DropdownProps) {
  const theme = useTheme();
  const [sheetVisible, setSheetVisible] = useState(false);

  const selectedLabel =
    value != null ? options.find((o) => o.value === value)?.label : placeholder;

  const openSheet = () => {
    if (disabled) return;
    setSheetVisible(true);
  };

  const closeSheet = () => setSheetVisible(false);

  const handleSelect = (nextValue: string) => {
    setSheetVisible(false);
    onChange(nextValue);
  };

  const fieldStyle = [
    styles.field,
    {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    disabled && { backgroundColor: theme.colors.surfaceAlt },
  ];

  const textColor = disabled ? theme.colors.textTertiary : theme.colors.text;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
      <Pressable
        onPress={openSheet}
        accessibilityRole="button"
        accessibilityState={{ expanded: sheetVisible }}
        accessibilityLabel={label}
        disabled={disabled}
        style={fieldStyle}
      >
        <ThemedText type="small" style={[styles.selectedValue, { color: textColor }]}>
          {selectedLabel}
        </ThemedText>
        <ThemedText type="small" style={[styles.chevron, { color: textColor }]}>
          ▾
        </ThemedText>
      </Pressable>

      <OptionSheet
        visible={sheetVisible}
        title={label}
        options={options.map((o) => ({ value: o.value, label: o.label }))}
        onSelect={handleSelect}
        onClose={closeSheet}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 500,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  selectedValue: {
    flex: 1,
    fontSize: 16,
  },
  chevron: {
    fontSize: 16,
  },
});

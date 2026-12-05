import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accents, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface SheetOption {
  value: string;
  label: string;
  description?: string;
}

/**
 * Bottom-sheet single-choice picker.
 *
 * One sheet instance is reused for multi-step flows (permission → scope) by
 * swapping the options, because nesting a second `Modal` inside an open one is
 * unreliable on Android.
 */
export function OptionSheet({
  visible,
  title,
  description,
  options,
  onSelect,
  onClose,
  isLoading = false,
  errorText = null,
  emptyLabel = 'Nothing available.',
}: {
  visible: boolean;
  title: string;
  description?: string;
  options: SheetOption[];
  onSelect: (value: string) => void;
  onClose: () => void;
  isLoading?: boolean;
  errorText?: string | null;
  emptyLabel?: string;
}) {
  const theme = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={styles.dismissArea}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <View style={[styles.sheet, { backgroundColor: theme.background }]}>
          <View style={styles.header}>
            <View style={styles.headerTitles}>
              <ThemedText type="smallBold">{title}</ThemedText>
              {description ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {description}
                </ThemedText>
              ) : null}
            </View>
            <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button">
              <ThemedText type="small" style={styles.close}>
                Close
              </ThemedText>
            </Pressable>
          </View>

          {isLoading ? (
            <ActivityIndicator style={styles.loading} />
          ) : errorText ? (
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.message}
            >
              {errorText}
            </ThemedText>
          ) : options.length === 0 ? (
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={styles.message}
            >
              {emptyLabel}
            </ThemedText>
          ) : (
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  onPress={() => onSelect(option.value)}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  style={({ pressed }) => [
                    styles.option,
                    pressed && styles.pressed,
                  ]}
                >
                  <ThemedText type="smallBold">{option.label}</ThemedText>
                  {option.description ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {option.description}
                    </ThemedText>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '72%',
    borderTopLeftRadius: Spacing.three,
    borderTopRightRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.five,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  headerTitles: {
    flex: 1,
    gap: Spacing.half,
  },
  close: {
    color: Accents.blue.color,
  },
  loading: {
    paddingVertical: Spacing.four,
  },
  message: {
    paddingVertical: Spacing.three,
  },
  list: {
    flexGrow: 0,
  },
  option: {
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128, 128, 128, 0.35)',
    gap: Spacing.half,
  },
  pressed: {
    opacity: 0.7,
  },
});

import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Button } from '@/components/ui/button';
import { useTheme } from '@/hooks/use-theme';
import { describeApiError } from '@/lib/api/error-copy';

export type ErrorStateProps = {
  error: unknown;
  onRetry?: () => void;
  hint?: string;
  /** `inline` sits in a card/list; `screen` fills a route that failed. */
  variant?: 'inline' | 'screen';
  style?: StyleProp<ViewStyle>;
};

/**
 * One wording per failure status, driven by `describeApiError`.
 *
 * Retry is offered only when retrying can help (network / 5xx); a denial or a
 * missing record never shows a button that cannot change the outcome.
 */
export function ErrorState({
  error,
  onRetry,
  hint,
  variant = 'inline',
  style,
}: ErrorStateProps) {
  const theme = useTheme();
  const { title, description, retryable } = describeApiError(error);
  const danger = theme.colors.tone.danger;

  const retry =
    onRetry && retryable ? (
      <Button
        label="Retry"
        variant="secondary"
        onPress={onRetry}
        style={styles.retry}
      />
    ) : null;

  if (variant === 'screen') {
    return (
      <View style={[styles.screen, style]} accessibilityRole="alert">
        <Text style={[styles.screenTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text style={[styles.screenDescription, { color: theme.colors.textSecondary }]}>
          {description}
        </Text>
        {hint ? (
          <Text style={[styles.screenDescription, { color: theme.colors.textSecondary }]}>
            {hint}
          </Text>
        ) : null}
        {retry}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.inline,
        { backgroundColor: danger.bg, borderColor: danger.border },
        style,
      ]}
      accessibilityRole="alert"
    >
      <Text style={[styles.inlineTitle, { color: danger.fg }]}>{title}</Text>
      <Text style={[styles.inlineDescription, { color: theme.colors.textSecondary }]}>
        {description}
      </Text>
      {hint ? (
        <Text style={[styles.inlineDescription, { color: theme.colors.textSecondary }]}>
          {hint}
        </Text>
      ) : null}
      {retry}
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    padding: 12,
  },
  inlineTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 700,
  },
  inlineDescription: {
    fontSize: 13,
    lineHeight: 18,
  },
  screen: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  screenTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
    textAlign: 'center',
  },
  screenDescription: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 360,
  },
  retry: {
    marginTop: 8,
    minWidth: 120,
    alignSelf: 'center',
  },
});

import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FormError } from '@/components/feedback/form-error';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { loginSchema, type LoginInput } from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';
import { useTheme } from '@/hooks/use-theme';
import { applyApiError } from '@/lib/utils/form-errors';
import { useUiStore } from '@/store/use-ui-store';
import { Space, Typography } from '@/theme';

export default function LoginScreen() {
  const { status, login } = useSession();
  const theme = useTheme();
  const sessionExpired = useUiStore((state) => state.sessionExpired);
  const clearSessionExpired = useUiStore((state) => state.clearSessionExpired);
  const [serverError, setServerError] = useState<string | null>(null);
  const [retryIn, setRetryIn] = useState(0);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
  });

  // Lockout countdown for 429 (backend allows 15 failed logins / 15 min).
  useEffect(() => {
    if (retryIn <= 0) return;
    const timer = setTimeout(() => setRetryIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [retryIn]);

  if (status === 'authenticated') {
    return <Redirect href="/" />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    clearSessionExpired();
    try {
      await login(values.identifier, values.password);
      router.replace('/');
    } catch (error) {
      const apiError = applyApiError(error, {
        fields: ['identifier', 'password'],
        fieldMap: { email: 'identifier', username: 'identifier' },
        setError: (field, message) =>
          setError(field as keyof LoginInput, { message }),
        setServerError,
      });
      if (apiError.isThrottled && apiError.retryAfter) {
        setRetryIn(apiError.retryAfter);
      }
    }
  });

  const locked = retryIn > 0;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <ThemedView style={styles.card}>
          <View>
            <ThemedText type="subtitle" style={styles.title}>
              Sign in
            </ThemedText>
            <ThemedText themeColor="textSecondary" type="small">
              Use your POMS email address or username.
            </ThemedText>
          </View>

          {sessionExpired && !serverError ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.notice,
                {
                  backgroundColor: theme.colors.tone.warning.bg,
                  borderColor: theme.colors.tone.warning.border,
                },
              ]}
            >
              <ThemedText
                style={[Typography.caption, { color: theme.colors.tone.warning.fg }]}
              >
                Your session expired. Sign in again to continue.
              </ThemedText>
            </View>
          ) : null}

          <FormError
            message={
              locked
                ? `Too many attempts. Try again in ${retryIn}s.`
                : serverError
            }
          />

          <View style={styles.fields}>
            <Controller
              control={control}
              name="identifier"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label="Email or username"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="username"
                  returnKeyType="next"
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label="Password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  secureTextEntry
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={() => void onSubmit()}
                />
              )}
            />
          </View>

          <Button
            label={locked ? `Try again in ${retryIn}s` : 'Sign in'}
            onPress={() => void onSubmit()}
            loading={isSubmitting}
            disabled={locked}
          />

          <Link href="/forgot-password" style={styles.link}>
            Forgot password?
          </Link>
        </ThemedView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.three,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: Spacing.three,
    borderRadius: Spacing.three,
    padding: Spacing.four,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    marginBottom: Spacing.half,
  },
  fields: {
    gap: Spacing.three,
  },
  notice: {
    borderWidth: 1,
    borderRadius: Space[2],
    paddingHorizontal: Space[3],
    paddingVertical: Space[2],
  },
  link: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#3C87F7',
  },
});

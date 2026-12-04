import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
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
import { StateView } from '@/components/feedback/screen-states';
import { FormError } from '@/components/feedback/form-error';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { authApi } from '@/features/auth/api';
import { resetPasswordSchema, type ResetPasswordInput } from '@/features/auth/schemas';
import { applyApiError } from '@/lib/utils/form-errors';

function readTokenParam(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const tokenFromLink = readTokenParam(params.token);
  const [reset, setReset] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: tokenFromLink, password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await authApi.resetPassword(values.token, values.password);
      setReset(true);
    } catch (error) {
      applyApiError(error, {
        fields: ['token', 'password', 'confirmPassword'],
        setError: (field, message) =>
          setError(field as keyof ResetPasswordInput, { message }),
        setServerError,
      });
    }
  });

  if (reset) {
    return (
      <StateView
        title="Password reset"
        description="Your password has been changed. You can now sign in with the new password."
      >
        <Link href="/login" style={styles.link}>
          Go to sign in
        </Link>
      </StateView>
    );
  }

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
              Reset password
            </ThemedText>
            <ThemedText themeColor="textSecondary" type="small">
              Choose a new password for your account.
            </ThemedText>
          </View>

          <FormError message={serverError} />

          <View style={styles.fields}>
            {/* No token in the deep link: let the user paste it manually. */}
            {tokenFromLink ? null : (
              <Controller
                control={control}
                name="token"
                render={({ field: { onChange, onBlur, value }, fieldState }) => (
                  <TextField
                    label="Reset token"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={fieldState.error?.message}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="From the reset email"
                  />
                )}
              />
            )}
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label="New password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  secureTextEntry
                  textContentType="newPassword"
                  returnKeyType="next"
                />
              )}
            />
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label="Confirm new password"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  secureTextEntry
                  textContentType="newPassword"
                  returnKeyType="done"
                  onSubmitEditing={() => void onSubmit()}
                />
              )}
            />
          </View>

          <Button
            label="Reset password"
            onPress={() => void onSubmit()}
            loading={isSubmitting}
          />

          <Link href="/login" style={styles.link}>
            Back to sign in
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
  link: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#3C87F7',
  },
});

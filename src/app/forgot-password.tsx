import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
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
import {
  forgotPasswordSchema,
  type ForgotPasswordInput,
} from '@/features/auth/schemas';
import { applyApiError } from '@/lib/utils/form-errors';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      // The endpoint always answers 204 (no account enumeration).
      await authApi.forgotPassword(values.email);
      setSent(true);
    } catch (error) {
      applyApiError(error, {
        fields: ['email'],
        setError: (field, message) =>
          setError(field as keyof ForgotPasswordInput, { message }),
        setServerError,
      });
    }
  });

  if (sent) {
    return (
      <StateView
        title={t('authentication:forgot.sentTitle')}
        description={t('authentication:forgot.sentDescription')}
      >
        <Link href="/login" style={styles.link}>
          {t('common:actions.backToSignIn')}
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
              {t('authentication:forgot.title')}
            </ThemedText>
            <ThemedText themeColor="textSecondary" type="small">
              {t('authentication:forgot.description')}
            </ThemedText>
          </View>

          <FormError message={serverError} />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value }, fieldState }) => (
              <TextField
                label={t('authentication:forgot.email')}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={fieldState.error?.message}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="done"
                onSubmitEditing={() => void onSubmit()}
              />
            )}
          />

          <Button
            label={t('authentication:forgot.submit')}
            onPress={() => void onSubmit()}
            loading={isSubmitting}
          />

          <Link href="/login" style={styles.link}>
            {t('common:actions.backToSignIn')}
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
  link: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#3C87F7',
  },
});

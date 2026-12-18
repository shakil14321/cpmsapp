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

import { FormError } from '@/components/feedback/form-error';
import { StateView } from '@/components/feedback/screen-states';
import { RequireAuth } from '@/components/guards/require-auth';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { authApi } from '@/features/auth/api';
import {
  changePasswordSchema,
  type ChangePasswordInput,
} from '@/features/auth/schemas';
import { applyApiError } from '@/lib/utils/form-errors';

/** Self-service password change for the signed-in account. */
export default function ChangePasswordScreen() {
  return (
    <RequireAuth>
      <ChangePasswordBody />
    </RequireAuth>
  );
}

function ChangePasswordBody() {
  const { t } = useTranslation();
  const [changed, setChanged] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await authApi.changePassword({
        current_password: values.currentPassword,
        new_password: values.password,
      });
      setChanged(true);
    } catch (error) {
      applyApiError(error, {
        fields: ['currentPassword', 'password', 'confirmPassword'],
        setError: (field, message) =>
          setError(field as keyof ChangePasswordInput, { message }),
        setServerError,
        // Server-side names → form names.
        fieldMap: {
          current_password: 'currentPassword',
          new_password: 'password',
        },
      });
    }
  });

  if (changed) {
    return (
      <StateView
        title={t('authentication:changePassword.doneTitle')}
        description={t('authentication:changePassword.updated')}
      >
        <Link href="/profile" style={styles.link}>
          {t('common:actions.backToProfile')}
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
              {t('authentication:changePassword.title')}
            </ThemedText>
            <ThemedText themeColor="textSecondary" type="small">
              {t('authentication:changePassword.descriptionMobile')}
            </ThemedText>
          </View>

          <FormError message={serverError} />

          <View style={styles.fields}>
            <Controller
              control={control}
              name="currentPassword"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label={t('authentication:changePassword.current')}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  secureTextEntry
                  textContentType="password"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              )}
            />
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label={t('authentication:changePassword.new')}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  secureTextEntry
                  textContentType="newPassword"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              )}
            />
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label={t('authentication:changePassword.confirm')}
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  secureTextEntry
                  textContentType="newPassword"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={() => void onSubmit()}
                />
              )}
            />
          </View>

          <Button
            label={t('authentication:changePassword.submit')}
            onPress={() => void onSubmit()}
            loading={isSubmitting}
          />

          <Link href="/profile" style={styles.link}>
            {t('common:actions.backToProfile')}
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
    fontSize: 24,
    lineHeight: 30,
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

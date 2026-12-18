import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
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
import { acceptInvitationSchema } from '@/features/auth/schemas';
import i18n from '@/i18n';
import { applyApiError } from '@/lib/utils/form-errors';
import { z } from 'zod';

function readTokenParam(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

/** Invitation form: password rules + a token that may come from the link. */
const acceptFormSchema = acceptInvitationSchema.extend({
  token: z.string().trim().min(1, i18n.t('validation:invitationTokenRequired')),
});

type AcceptFormInput = z.infer<typeof acceptFormSchema>;

/**
 * Activates an invited account by setting its password
 * (`POST /invitations/accept/`, public endpoint). Afterwards the user signs
 * in normally.
 */
export default function AcceptInvitationScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token?: string }>();
  const tokenFromLink = readTokenParam(params.token);
  const [accepted, setAccepted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<AcceptFormInput>({
    resolver: zodResolver(acceptFormSchema),
    defaultValues: { token: tokenFromLink, password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await authApi.acceptInvitation(values.token, values.password);
      setAccepted(true);
    } catch (error) {
      applyApiError(error, {
        fields: ['token', 'password', 'confirmPassword'],
        setError: (field, message) =>
          setError(field as keyof AcceptFormInput, { message }),
        setServerError,
      });
    }
  });

  if (accepted) {
    return (
      <StateView
        title={t('authentication:accept.acceptedTitle')}
        description={t('authentication:accept.acceptedDescription')}
      >
        <Link href="/login" style={styles.link}>
          {t('common:actions.goToSignIn')}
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
              {t('authentication:accept.title')}
            </ThemedText>
            <ThemedText themeColor="textSecondary" type="small">
              {t('authentication:accept.description')}
            </ThemedText>
          </View>

          <FormError message={serverError} />

          <View style={styles.fields}>
            {tokenFromLink ? null : (
              <Controller
                control={control}
                name="token"
                render={({ field: { onChange, onBlur, value }, fieldState }) => (
                  <TextField
                    label={t('authentication:accept.token')}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    error={fieldState.error?.message}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder={t('authentication:accept.tokenPlaceholder')}
                  />
                )}
              />
            )}
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label={t('authentication:accept.password')}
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
                  label={t('authentication:accept.confirmPassword')}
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
            label={t('authentication:accept.submit')}
            onPress={() => void onSubmit()}
            loading={isSubmitting}
          />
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

import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FormError } from '@/components/feedback/form-error';
import { LoadingView } from '@/components/feedback/screen-states';
import { RequireAuth } from '@/components/guards/require-auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { SectionHeader } from '@/components/ui/section-header';
import { TextField } from '@/components/ui/text-field';
import { authApi } from '@/features/auth/api';
import {
  profileSchema,
  type ProfileInput,
} from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';
import { useSignOut } from '@/features/auth/use-sign-out';
import { useTheme } from '@/hooks/use-theme';
import { formatDate, humanize } from '@/lib/utils/format';
import { applyApiError } from '@/lib/utils/form-errors';

/** Self-service account screen: identity, roles, profile edit, verification. */
export default function ProfileScreen() {
  return (
    <RequireAuth>
      <ProfileBody />
    </RequireAuth>
  );
}

function ProfileBody() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { user, updateUser, can } = useSession();
  const confirmSignOut = useSignOut();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [resendState, setResendState] = useState<
    'idle' | 'sending' | 'sent' | 'error'
  >('idle');

  const canEdit = can('employees.edit_profile');

  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: user?.full_name ?? '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    setSaved(false);
    try {
      const updated = await authApi.updateProfile({
        full_name: values.fullName,
      });
      updateUser(updated);
      setSaved(true);
    } catch (error) {
      applyApiError(error, {
        fields: ['fullName'],
        setError: (field, message) =>
          setError(field as keyof ProfileInput, { message }),
        setServerError,
        fieldMap: { full_name: 'fullName' },
      });
    }
  });

  const handleResend = async () => {
    setResendState('sending');
    try {
      await authApi.resendVerification();
      setResendState('sent');
    } catch {
      setResendState('error');
    }
  };

  // The session guarantees a user once authenticated; this guards a deep
  // link that resolves before the identity lands.
  if (!user) {
    return <LoadingView label={t('common:states.loadingProfile')} />;
  }

  const displayName = user.full_name || user.username;

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.colors.canvas }]}
      contentContainerStyle={styles.scrollContent}
    >
      {/* Identity */}
      <Card padding="lg" style={styles.stack}>
        <View style={styles.identityHeader}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.accent }]}>
            <Text style={[styles.avatarText, { color: theme.colors.onAccent }]}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View style={styles.identityText}>
            <Text
              numberOfLines={1}
              style={[styles.name, { color: theme.colors.text }]}
            >
              {displayName}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.meta, { color: theme.colors.textSecondary }]}
            >
              @{user.username}
              {user.employee_code ? ` · ${user.employee_code}` : ''}
            </Text>
          </View>
        </View>

        <View style={styles.badgeRow}>
          <Badge
            label={user.email_verified_at ? t('settings:profile.emailVerified') : t('settings:profile.emailNotVerified')}
            tone={user.email_verified_at ? 'success' : 'warning'}
            dot
          />
          <Badge label={user.is_active ? t('settings:profile.activeAccount') : t('settings:profile.inactiveAccount')} tone={user.is_active ? 'success' : 'neutral'} />
        </View>

        {/* Verification */}
        {!user.email_verified_at ? (
          <View style={styles.verifyRow}>
            {resendState === 'sent' ? (
              <Badge label={t('settings:profile.verificationSent')} tone="success" />
            ) : (
              <Button
                label={resendState === 'sending' ? t('authentication:forgot.sending') : t('settings:profile.resendVerification')}
                variant="ghost"
                size="sm"
                loading={resendState === 'sending'}
                onPress={() => void handleResend()}
              />
            )}
            {resendState === 'error' ? (
              <Badge label={t('settings:profile.resendError')} tone="danger" />
            ) : null}
          </View>
        ) : null}
      </Card>

      {/* Language */}
      <Card style={styles.stack}>
        <SectionHeader
          title={t('common:language.title')}
          subtitle={t('common:language.description')}
        />
        <LanguageSwitcher />
      </Card>

      {/* Account facts */}
      <Card style={styles.stack}>
        <SectionHeader title={t('settings:profile.account')} />
        <DetailRow label={t('common:labels.email')} value={user.email} />
        <DetailRow label={t('settings:profile.accountCreated')} value={formatDate(user.date_joined)} />
        <DetailRow
          label={t('settings:profile.systemRole')}
          value={user.role_display ?? t('settings:profile.systemRoleDynamic')}
        />
        <ChipRow label={t('common:labels.roles')} values={user.roles.map(humanize)} />
        <ChipRow label={t('common:labels.departments')} values={user.departments.map(humanize)} />
      </Card>

      {/* Editable name — only when the backend grants the permission. */}
      <Card style={styles.stack}>
        <SectionHeader
          title={t('settings:profile.detailsTitle')}
          subtitle={
            canEdit
              ? t('settings:profile.editAllowed')
              : t('settings:profile.editDenied')
          }
        />

        {canEdit ? (
          <>
            <FormError message={serverError} />
            <Controller
              control={control}
              name="fullName"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label={t('common:labels.fullName')}
                  value={value}
                  onChangeText={(text) => {
                    onChange(text);
                    setSaved(false);
                  }}
                  onBlur={onBlur}
                  error={fieldState.error?.message}
                  autoCapitalize="words"
                  returnKeyType="done"
                  onSubmitEditing={() => void onSubmit()}
                />
              )}
            />
            {saved ? <Badge label={t('settings:profile.saved')} tone="success" dot /> : null}
            <Button
              label={t('common:actions.saveChanges')}
              fullWidth
              onPress={() => void onSubmit()}
              loading={isSubmitting}
            />
          </>
        ) : null}
      </Card>

      {/* Security */}
      <Card style={styles.stack}>
        <SectionHeader
          title={t('settings:profile.security')}
          subtitle={t('settings:profile.securityDescription')}
        />
        <Button
          label={t('common:actions.changePassword')}
          variant="secondary"
          fullWidth
          onPress={() => router.push('/change-password')}
        />
      </Card>

      {/* Session */}
      <Card style={styles.stack}>
        <SectionHeader
          title={t('common:labels.session')}
          subtitle={t('settings:profile.sessionDescription')}
        />
        <Button label={t('common:actions.signOut')} variant="danger" fullWidth onPress={confirmSignOut} />
      </Card>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
      <Text
        numberOfLines={1}
        style={[styles.detailValue, { color: theme.colors.text }]}
      >
        {value}
      </Text>
    </View>
  );
}

function ChipRow({ label, values }: { label: string; values: string[] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.chipRow}>
      <Text style={[styles.detailLabel, { color: theme.colors.textSecondary }]}>
        {label}
      </Text>
      <View style={styles.chips}>
        {values.length === 0 ? (
          <Text style={[styles.detailValue, { color: theme.colors.text }]}>{t('common:labels.none')}</Text>
        ) : (
          values.map((value) => <Chip key={value} label={value} size="sm" />)
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 56,
  },
  stack: {
    gap: 12,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 700,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 700,
  },
  meta: {
    fontSize: 13,
    lineHeight: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  verifyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 2,
  },
  detailLabel: {
    flexShrink: 0,
    width: 120,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: 500,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 600,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 2,
  },
  chips: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 4,
  },
});

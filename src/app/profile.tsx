import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FormError } from '@/components/feedback/form-error';
import { LoadingView } from '@/components/feedback/screen-states';
import { RequireAuth } from '@/components/guards/require-auth';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { authApi } from '@/features/auth/api';
import {
  profileSchema,
  type ProfileInput,
} from '@/features/auth/schemas';
import { useSession } from '@/features/auth/session';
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
  const { user, updateUser, can } = useSession();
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
    return <LoadingView label="Loading your profile…" />;
  }

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      {/* Identity */}
      <ThemedView style={styles.card}>
        <View style={styles.identityHeader}>
          <View style={styles.avatar}>
            <ThemedText type="subtitle" style={styles.avatarText}>
              {(user.full_name || user.username).charAt(0).toUpperCase()}
            </ThemedText>
          </View>
          <View style={styles.identityText}>
            <ThemedText type="subtitle" numberOfLines={1}>
              {user.full_name || user.username}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              @{user.username}
              {user.employee_code ? ` · ${user.employee_code}` : ''}
            </ThemedText>
          </View>
        </View>

        {/* Verification */}
        <View style={styles.verifyRow}>
          {user.email_verified_at ? (
            <ThemedText type="small" style={styles.verified}>
              Email verified
            </ThemedText>
          ) : (
            <>
              <ThemedText type="small" style={styles.unverified}>
                Email not verified
              </ThemedText>
              {resendState === 'sent' ? (
                <ThemedText type="small" themeColor="textSecondary">
                  Check your inbox
                </ThemedText>
              ) : (
                <Pressable
                  onPress={() => void handleResend()}
                  disabled={resendState === 'sending'}
                  hitSlop={8}
                  accessibilityRole="button"
                >
                  <ThemedText type="small" style={styles.linkText}>
                    {resendState === 'sending' ? 'Sending…' : 'Resend email'}
                  </ThemedText>
                </Pressable>
              )}
              {resendState === 'error' ? (
                <ThemedText type="small" style={styles.errorText}>
                  Could not send — try again.
                </ThemedText>
              ) : null}
            </>
          )}
        </View>

        <DetailRow label="Email" value={user.email} />
        <DetailRow label="Account created" value={formatDate(user.date_joined)} />
        <DetailRow
          label="System role"
          value={user.role_display ?? '— (dynamic RBAC roles below)'}
        />
        <ChipRow label="Roles" values={user.roles.map(humanize)} />
        <ChipRow label="Departments" values={user.departments.map(humanize)} />
      </ThemedView>

      {/* Editable name — only when the backend grants the permission. */}
      <ThemedView style={styles.card}>
        <View>
          <ThemedText type="smallBold">Profile details</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {canEdit
              ? 'Your full name is shown across orders, assignments and reports.'
              : 'Your role does not allow editing your own profile.'}
          </ThemedText>
        </View>

        {canEdit ? (
          <>
            <FormError message={serverError} />
            <Controller
              control={control}
              name="fullName"
              render={({ field: { onChange, onBlur, value }, fieldState }) => (
                <TextField
                  label="Full name"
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
            {saved ? (
              <ThemedText type="small" style={styles.verified}>
                Profile updated.
              </ThemedText>
            ) : null}
            <Button
              label="Save changes"
              onPress={() => void onSubmit()}
              loading={isSubmitting}
            />
          </>
        ) : null}
      </ThemedView>

      <Link href="/change-password" style={styles.link}>
        Change password
      </Link>
    </ScrollView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.detailLabel}
      >
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.detailValue} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
  );
}

function ChipRow({ label, values }: { label: string; values: string[] }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.detailLabel}
      >
        {label}
      </ThemedText>
      <View style={styles.chipRow}>
        {values.length === 0 ? (
          <ThemedText type="smallBold">None</ThemedText>
        ) : (
          values.map((value) => (
            <View key={value} style={styles.chip}>
              <ThemedText type="small" style={styles.chipText}>
                {value}
              </ThemedText>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: {
    gap: Spacing.two,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  identityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(60, 135, 247, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#3C87F7',
    fontSize: 22,
    fontWeight: '700',
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  verifyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.half,
  },
  verified: {
    color: '#16A34A',
  },
  unverified: {
    color: '#D97706',
  },
  errorText: {
    color: '#DC2626',
  },
  linkText: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.half,
  },
  detailLabel: {
    flexShrink: 0,
    width: 120,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
  },
  chipRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: Spacing.one,
  },
  chip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Spacing.one,
    backgroundColor: 'rgba(60, 135, 247, 0.12)',
  },
  chipText: {
    color: '#3C87F7',
  },
  link: {
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
    color: '#3C87F7',
  },
});

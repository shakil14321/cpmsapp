import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { describeApiError } from '@/components/feedback/api-error-state';
import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import {
  useTargetConfiguration,
  useUpdateTargetConfiguration,
} from '@/features/targets/hooks';
import type { TargetConfiguration } from '@/features/targets/types';
import { enumLabel } from '@/i18n/labels';
import { errorSummary } from '@/lib/api/errors';
import { formatDate, formatNumber } from '@/lib/utils/format';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

/**
 * Edit the recurring values behind a target.
 *
 * The period rows themselves are read-only: they are the record credits point
 * at. A change is effective-dated by the backend — a new daily value starts
 * tomorrow and a new weekly value next Monday — so the running period keeps the
 * value it was generated with.
 */
function EditForm({ configuration }: { configuration: TargetConfiguration }) {
  const { t } = useTranslation();
  const update = useUpdateTargetConfiguration();
  const [dailyTarget, setDailyTarget] = useState(
    String(configuration.daily_target),
  );
  const [weeklyTarget, setWeeklyTarget] = useState(
    String(configuration.weekly_target),
  );
  const [notes, setNotes] = useState(configuration.notes);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const isDeactivated = configuration.status === 'INACTIVE';

  const submit = () => {
    setFormError(null);

    const next: Record<string, string> = {};
    const daily = Number(dailyTarget);
    if (!Number.isInteger(daily) || daily < 1) {
      next.daily_target = t('validation:atLeast1');
    }
    const weekly = Number(weeklyTarget);
    if (!Number.isInteger(weekly) || weekly < 1) {
      next.weekly_target = t('validation:atLeast1');
    }
    if (notes.trim().length > 500) next.notes = t('validation:max500');

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    update.mutate(
      {
        id: configuration.id,
        input: {
          daily_target: daily,
          weekly_target: weekly,
          notes: notes.trim(),
        },
      },
      {
        onSuccess: () => {
          Alert.alert(
            t('targets:mobileForm.updatedTitle'),
            t('targets:mobileForm.updatedBody'),
            [
              {
                text: t('common:actions.ok'),
                onPress: () =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace('/targets' as Href),
              },
            ],
          );
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Card style={styles.card}>
        <ThemedText type="smallBold">
          {t('targets:mobileForm.targetsTitle')}
        </ThemedText>
        <Field
          label={t('targets:configForm.employee')}
          value={`${configuration.employee.full_name} · ${configuration.employee.employee_code}`}
        />
        <Field
          label={t('targets:configForm.department')}
          value={enumLabel('department', configuration.department)}
        />
        <Field
          label={t('common:labels.status')}
          value={enumLabel('target', configuration.status)}
        />
        {!configuration.daily_started ? (
          <Field
            label={t('targets:mobileForm.dailyStartsLabel')}
            value={t('targets:mobileForm.startsValue', {
              value: formatNumber(configuration.daily_target),
              date: formatDate(configuration.daily_periods_from),
            })}
          />
        ) : null}
        {!configuration.weekly_started ? (
          <Field
            label={t('targets:mobileForm.weeklyStartsLabel')}
            value={t('targets:mobileForm.startsValue', {
              value: formatNumber(configuration.weekly_target),
              date: formatDate(configuration.weekly_periods_from),
            })}
          />
        ) : null}
        {configuration.next_daily_effective ? (
          <Field
            label={t('targets:mobileForm.nextDailyChange')}
            value={t('targets:mobileForm.startsValue', {
              value: formatNumber(
                configuration.pending_daily_target ?? configuration.daily_target,
              ),
              date: formatDate(configuration.next_daily_effective),
            })}
          />
        ) : null}
        {configuration.next_weekly_effective ? (
          <Field
            label={t('targets:mobileForm.nextWeeklyChange')}
            value={t('targets:mobileForm.startsValue', {
              value: formatNumber(
                configuration.pending_weekly_target ?? configuration.weekly_target,
              ),
              date: formatDate(configuration.next_weekly_effective),
            })}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">
          {t('targets:mobileForm.howChangeTitle')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('targets:mobileForm.howChangeBody')}
        </ThemedText>

        {isDeactivated ? (
          <ThemedText type="small" style={styles.warning}>
            {t('targets:mobileForm.deactivated')}
          </ThemedText>
        ) : null}

        <TextField
          label={t('targets:mobileForm.dailyTargetLabel')}
          value={dailyTarget}
          onChangeText={setDailyTarget}
          error={errors.daily_target}
          hint={t('targets:configForm.dailyHint')}
          keyboardType="number-pad"
          editable={!isDeactivated}
        />
        <TextField
          label={t('targets:mobileForm.weeklyTargetLabel')}
          value={weeklyTarget}
          onChangeText={setWeeklyTarget}
          error={errors.weekly_target}
          hint={t('targets:configForm.weeklyHint')}
          keyboardType="number-pad"
          editable={!isDeactivated}
        />
        <TextArea
          label={t('targets:configForm.notes')}
          value={notes}
          onChangeText={setNotes}
          error={errors.notes}
          placeholder={t('targets:configForm.notesPlaceholder')}
          maxLength={500}
          editable={!isDeactivated}
        />
      </Card>

      {formError ? (
        <View style={styles.alert}>
          <ThemedText type="small" style={styles.alertText}>
            {formError}
          </ThemedText>
        </View>
      ) : null}

      <Button
        label={
          update.isPending
            ? t('orders:details.saving')
            : t('targets:mobileForm.saveTarget')
        }
        loading={update.isPending}
        disabled={update.isPending || isDeactivated}
        onPress={submit}
      />
    </ScrollView>
  );
}

function EditScreen() {
  const { t } = useTranslation();
  const { configurationId } = useLocalSearchParams<{
    configurationId?: string;
  }>();
  const query = useTargetConfiguration(configurationId);

  if (query.isPending) {
    return <LoadingView label={t('targets:details.loading')} />;
  }

  if (query.isError) {
    const { title, description, retryable } = describeApiError(query.error);
    return (
      <StateView title={title} description={description}>
        {retryable ? (
          <Button
            label={t('common:actions.retry')}
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.action}
          />
        ) : null}
        <Button
          label={t('targets:details.backToTargets')}
          variant="ghost"
          onPress={() => router.replace('/targets' as Href)}
          style={styles.action}
        />
      </StateView>
    );
  }

  return <EditForm configuration={query.data} />;
}

export default function EditTargetScreen() {
  const { t } = useTranslation();
  return (
    <>
      <Stack.Screen
        options={{ title: t('navigation:screenTitles.editTarget') }}
      />
      <RequirePermission permissions={['targets.manage_targets']}>
        <EditScreen />
      </RequirePermission>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  field: {
    gap: 2,
  },
  warning: {
    color: '#B45309',
  },
  alert: {
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
    borderColor: '#DC2626',
    borderWidth: 1,
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  alertText: {
    color: '#991B1B',
  },
  action: {
    marginTop: Spacing.two,
    minWidth: 180,
  },
});

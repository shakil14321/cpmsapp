import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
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
import { errorSummary } from '@/lib/api/errors';
import { formatDate, formatNumber, humanize } from '@/lib/utils/format';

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
      next.daily_target = 'Enter a whole number of at least 1.';
    }
    const weekly = Number(weeklyTarget);
    if (!Number.isInteger(weekly) || weekly < 1) {
      next.weekly_target = 'Enter a whole number of at least 1.';
    }
    if (notes.trim().length > 500) next.notes = 'At most 500 characters.';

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
            'Target updated',
            'The new daily value starts tomorrow and the new weekly value next Monday. The current period keeps its value.',
            [
              {
                text: 'OK',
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
        <ThemedText type="smallBold">Target</ThemedText>
        <Field
          label="Employee"
          value={`${configuration.employee.full_name} · ${configuration.employee.employee_code}`}
        />
        <Field label="Department" value={humanize(configuration.department)} />
        <Field label="Status" value={humanize(configuration.status)} />
        {!configuration.daily_started ? (
          <Field
            label="Daily starts"
            value={`${formatNumber(configuration.daily_target)} on ${formatDate(configuration.daily_periods_from)}`}
          />
        ) : null}
        {!configuration.weekly_started ? (
          <Field
            label="Weekly starts"
            value={`${formatNumber(configuration.weekly_target)} on ${formatDate(configuration.weekly_periods_from)}`}
          />
        ) : null}
        {configuration.next_daily_effective ? (
          <Field
            label="Next daily change"
            value={`${formatNumber(configuration.pending_daily_target ?? configuration.daily_target)} on ${formatDate(configuration.next_daily_effective)}`}
          />
        ) : null}
        {configuration.next_weekly_effective ? (
          <Field
            label="Next weekly change"
            value={`${formatNumber(configuration.pending_weekly_target ?? configuration.weekly_target)} on ${formatDate(configuration.next_weekly_effective)}`}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">How a change applies</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          A new daily value starts tomorrow and a new weekly value next Monday,
          so a weekly change made on a Monday starts the following Monday. A
          period that already runs is never rewritten.
        </ThemedText>

        {isDeactivated ? (
          <ThemedText type="small" style={styles.warning}>
            This configuration is deactivated. Create a new target instead of
            editing this one.
          </ThemedText>
        ) : null}

        <TextField
          label="Daily target *"
          value={dailyTarget}
          onChangeText={setDailyTarget}
          error={errors.daily_target}
          hint="Completed orders expected on every calendar day."
          keyboardType="number-pad"
          editable={!isDeactivated}
        />
        <TextField
          label="Weekly target *"
          value={weeklyTarget}
          onChangeText={setWeeklyTarget}
          error={errors.weekly_target}
          hint="Full Monday–Sunday target. Holidays never reduce it."
          keyboardType="number-pad"
          editable={!isDeactivated}
        />
        <TextArea
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          error={errors.notes}
          placeholder="Optional note for administrators"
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
        label={update.isPending ? 'Saving…' : 'Save target'}
        loading={update.isPending}
        disabled={update.isPending || isDeactivated}
        onPress={submit}
      />
    </ScrollView>
  );
}

function EditScreen() {
  const { configurationId } = useLocalSearchParams<{
    configurationId?: string;
  }>();
  const query = useTargetConfiguration(configurationId);

  if (query.isPending) {
    return <LoadingView label="Loading target…" />;
  }

  if (query.isError) {
    const { title, description, retryable } = describeApiError(query.error);
    return (
      <StateView title={title} description={description}>
        {retryable ? (
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.action}
          />
        ) : null}
        <Button
          label="Back to targets"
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
  return (
    <>
      <Stack.Screen options={{ title: 'Edit target' }} />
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

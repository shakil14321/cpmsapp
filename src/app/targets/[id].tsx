import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { describeApiError } from '@/components/feedback/api-error-state';
import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { TargetProgress } from '@/features/targets/components/target-progress';
import { useTarget } from '@/features/targets/hooks';
import type { EmployeeTarget } from '@/features/targets/types';
import { formatDate, formatNumber, humanize } from '@/lib/utils/format';

/** Inclusive number of days covered by an ISO date range. */
function daysInRange(start: string, end: string): number {
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 0;
  return Math.round((endMs - startMs) / 86_400_000) + 1;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold">{value}</ThemedText>
    </View>
  );
}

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

function TargetDetail({ target }: { target: EmployeeTarget }) {
  const { can } = useSession();
  const frozen = target.achieved_count > 0;
  const remaining = Math.max(0, target.target_count - target.achieved_count);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Card style={styles.card}>
        <ThemedText type="smallBold">Achievement</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Completion credits the backend attributed to this target.
        </ThemedText>

        <TargetProgress
          achieved={target.achieved_count}
          target={target.target_count}
        />

        <View style={styles.stats}>
          <Stat label="Target" value={formatNumber(target.target_count)} />
          <Stat label="Achieved" value={formatNumber(target.achieved_count)} />
          <Stat label="Remaining" value={formatNumber(remaining)} />
          <Stat label="Over" value={formatNumber(target.overachievement)} />
        </View>

        {target.base_target !== null &&
        target.base_target !== target.target_count ? (
          <ThemedText type="small" themeColor="textSecondary">
            Weekly target adjusted from a base of{' '}
            {formatNumber(target.base_target)} to{' '}
            {formatNumber(target.target_count)} because{' '}
            {target.excluded_dates.length} working day(s) were excluded. Elapsed
            days are never removed retrospectively.
          </ThemedText>
        ) : null}

        {frozen ? (
          <ThemedText type="small" themeColor="textSecondary">
            This target already holds completion credits, so its employee,
            department, period type and date range can no longer change. Only the
            target count can still be adjusted, and only on the web client.
          </ThemedText>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Definition</ThemedText>
        <Field
          label="Employee"
          value={`${target.employee.full_name} · ${target.employee.employee_code}`}
        />
        <Field label="Department" value={humanize(target.department)} />
        <Field label="Period type" value={humanize(target.period_type)} />
        {target.working_days !== null ? (
          <Field
            label="Eligible working days"
            value={formatNumber(target.working_days)}
          />
        ) : null}
        <Field
          label="Source"
          value={target.is_managed ? 'Recurring configuration' : 'Manual target'}
        />
        <Field
          label="Date range"
          value={`${formatDate(target.start_date)} – ${formatDate(
            target.end_date,
          )} · ${formatNumber(daysInRange(target.start_date, target.end_date))} days`}
        />
        <Field
          label="Created"
          value={
            target.created_by
              ? `${formatDate(target.created_at)} by ${target.created_by.full_name}`
              : formatDate(target.created_at)
          }
        />
      </Card>

      {can('targets.manage_targets') ? (
        <Button
          label={frozen ? 'Adjust target count' : 'Edit target'}
          variant="secondary"
          onPress={() => router.push(`/targets/form?id=${target.id}` as Href)}
          style={styles.edit}
        />
      ) : null}
    </ScrollView>
  );
}

function TargetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useTarget(id);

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

  return <TargetDetail target={query.data} />;
}

/**
 * One employee target.
 *
 * Reads `GET /targets/{id}/`; the backend decides whether the caller may see it
 * (`targets.view_targets`) and answers 403 or 404 accordingly — the two are
 * rendered as distinct states. Editing is web-only (`targets.manage_targets`).
 */
export default function TargetScreenRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'Target' }} />
      <RequirePermission permissions={['targets.view_targets']}>
        <TargetScreen />
      </RequirePermission>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  card: {
    gap: Spacing.two,
  },
  stats: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  stat: {
    flex: 1,
    gap: 2,
  },
  field: {
    gap: 2,
  },
  action: {
    marginTop: Spacing.two,
    minWidth: 180,
  },
  edit: {
    marginTop: Spacing.two,
  },
});

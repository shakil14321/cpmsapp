import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AuthenticatedImage } from '@/components/shared/authenticated-image';
import { OverallStatusBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useTask } from '@/features/orders/hooks';
import type { Order } from '@/features/orders/types';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, formatNumber, humanize } from '@/lib/utils/format';

function TaskOrderCard({ order }: { order: Order }) {
  return (
    <Card style={styles.orderCard}>
      <View style={styles.orderHeader}>
        <ThemedText type="smallBold" numberOfLines={1} style={styles.orderNumber}>
          {order.order_number}
        </ThemedText>
        <OverallStatusBadge status={order.overall_status} />
      </View>
      <AuthenticatedImage
        src={order.generated_image ?? order.original_image}
        version={order.updated_at}
        style={styles.image}
        contentFit="contain"
        accessibilityLabel={`Order card for ${order.order_number}`}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Cutting: {order.cutting_man?.full_name ?? 'Unassigned'} · Operator:{' '}
        {order.operator?.full_name ?? 'Unassigned'}
      </ThemedText>
    </Card>
  );
}

function TaskDetail({ taskId }: { taskId: string }) {
  const query = useTask(taskId);

  if (query.isPending) {
    return (
      <>
        <Stack.Screen options={{ title: 'Task' }} />
        <LoadingView label="Loading task…" />
      </>
    );
  }

  if (query.isError || !query.data) {
    return (
      <>
        <Stack.Screen options={{ title: 'Task' }} />
        <StateView
          title="Could not load this task"
          description={query.isError ? errorMessage(query.error) : 'The task no longer exists.'}
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      </>
    );
  }

  const task = query.data;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: task.task_number }} />
      <ScreenHeader
        back
        title={task.task_number}
        subtitle={`${formatNumber(task.order_count)} order${task.order_count === 1 ? '' : 's'} · ${humanize(task.creation_mode)}`}
        right={<OverallStatusBadge status={task.aggregate_status} />}
      />

      <Card style={styles.card}>
        <ThemedText type="smallBold">Task details</ThemedText>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Creation mode</ThemedText>
          <ThemedText type="smallBold">{humanize(task.creation_mode)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Orders</ThemedText>
          <ThemedText type="smallBold">{formatNumber(task.order_count)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Total images</ThemedText>
          <ThemedText type="smallBold">{formatNumber(task.total_images)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Created</ThemedText>
          <ThemedText type="smallBold">{formatDate(task.created_at)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Created by</ThemedText>
          <ThemedText type="smallBold">{task.created_by?.full_name ?? 'system'}</ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Aggregate status is derived by the backend from this task&apos;s orders.
          Tasks are read-only; open an order to work on it.
        </ThemedText>
      </Card>

      <View style={styles.listHeader}>
        <ThemedText type="smallBold">Orders in this task</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatNumber(task.orders.length)} loaded
        </ThemedText>
      </View>

      {task.orders.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          This task has no orders.
        </ThemedText>
      ) : (
        task.orders.map((order) => <TaskOrderCard key={order.id} order={order} />)
      )}
    </ScrollView>
  );
}

/**
 * Task detail.
 *
 * `GET /tasks/{id}/` embeds every order, each with its own permission-checked
 * image URLs. Relative paths are resolved against the API origin by
 * `AuthenticatedImage`; the backend response is untouched.
 */
export default function TaskDetailsScreen() {
  const params = useLocalSearchParams();
  const rawId = params.id;
  const taskId = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!taskId) {
    return (
      <>
        <Stack.Screen options={{ title: 'Task' }} />
        <StateView title="Task unavailable" description="No task was selected." />
      </>
    );
  }

  return <TaskDetail taskId={taskId} />;
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orderCard: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  orderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  orderNumber: {
    flex: 1,
  },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Spacing.two,
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
});

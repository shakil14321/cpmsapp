import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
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
import { formatDate, formatNumber } from '@/lib/utils/format';

function TaskOrderCard({ order }: { order: Order }) {
  const { t } = useTranslation();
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
        accessibilityLabel={t('orders:orderCardA11y', {
          number: order.order_number,
        })}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('orders:employeeOrders.assigneesLine', {
          cutting:
            order.cutting_man?.full_name ?? t('orders:taskDetails.unassigned'),
          operator:
            order.operator?.full_name ?? t('orders:taskDetails.unassigned'),
        })}
      </ThemedText>
    </Card>
  );
}

function TaskDetail({ taskId }: { taskId: string }) {
  const { t } = useTranslation();
  const query = useTask(taskId);

  if (query.isPending) {
    return (
      <>
        <Stack.Screen
          options={{ title: t('orders:taskDetails.mobile.taskTitle') }}
        />
        <LoadingView label={t('orders:taskDetails.loading')} />
      </>
    );
  }

  if (query.isError || !query.data) {
    return (
      <>
        <Stack.Screen
          options={{ title: t('orders:taskDetails.mobile.taskTitle') }}
        />
        <StateView
          title={t('orders:taskDetails.mobile.loadError')}
          description={
            query.isError
              ? errorMessage(query.error)
              : t('orders:taskDetails.mobile.notFoundDescription')
          }
        >
          <Button
            label={t('common:actions.retry')}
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
        subtitle={`${t('orders:orderCount', {
          count: task.order_count,
          formattedCount: formatNumber(task.order_count),
        })} · ${t(`orders:creationModes.${task.creation_mode}`)}`}
        right={<OverallStatusBadge status={task.aggregate_status} />}
      />

      <Card style={styles.card}>
        <ThemedText type="smallBold">
          {t('orders:taskDetails.mobile.detailsTitle')}
        </ThemedText>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:taskDetails.creationMode')}
          </ThemedText>
          <ThemedText type="smallBold">
            {t(`orders:creationModes.${task.creation_mode}`)}
          </ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:taskDetails.mobile.orders')}
          </ThemedText>
          <ThemedText type="smallBold">
            {formatNumber(task.order_count)}
          </ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:taskDetails.totalImages')}
          </ThemedText>
          <ThemedText type="smallBold">
            {formatNumber(task.total_images)}
          </ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:taskDetails.created')}
          </ThemedText>
          <ThemedText type="smallBold">{formatDate(task.created_at)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:taskDetails.createdBy')}
          </ThemedText>
          <ThemedText type="smallBold">
            {task.created_by?.full_name ?? t('orders:taskDetails.mobile.system')}
          </ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:taskDetails.mobile.aggregateNote')}
        </ThemedText>
      </Card>

      <View style={styles.listHeader}>
        <ThemedText type="smallBold">
          {t('orders:taskDetails.mobile.ordersInTask')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:taskDetails.mobile.loaded', {
            formatted: formatNumber(task.orders.length),
          })}
        </ThemedText>
      </View>

      {task.orders.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:taskDetails.noOrders')}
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
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const rawId = params.id;
  const taskId = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!taskId) {
    return (
      <>
        <Stack.Screen
          options={{ title: t('orders:taskDetails.mobile.taskTitle') }}
        />
        <StateView
          title={t('orders:taskDetails.mobile.unavailableTitle')}
          description={t('orders:taskDetails.mobile.unavailableDescription')}
        />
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

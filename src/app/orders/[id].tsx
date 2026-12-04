import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { AuthenticatedImage } from '@/components/shared/authenticated-image';
import {
  OverallStatusBadge,
  ProductionStatusBadge,
} from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { CompleteButton } from '@/features/orders/components/complete-button';
import { useOrder } from '@/features/orders/hooks';
import type { Order } from '@/features/orders/types';
import { departmentStatus } from '@/features/orders/utils';
import { errorMessage } from '@/lib/api/errors';
import type { DepartmentCode, UserRef } from '@/lib/api/types';
import { formatDate, humanize } from '@/lib/utils/format';

function PersonLine({ label, person }: { label: string; person: UserRef | null }) {
  return (
    <View style={styles.departmentInfo}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" numberOfLines={1}>
        {person ? person.full_name : 'Unassigned'}
      </ThemedText>
      {person ? (
        <ThemedText type="small" themeColor="textSecondary">
          {person.employee_code}
        </ThemedText>
      ) : null}
    </View>
  );
}

function DepartmentBlock({
  order,
  department,
  canAct,
}: {
  order: Order;
  department: DepartmentCode;
  canAct: boolean;
}) {
  const label = department === 'CUTTING' ? 'Cutting' : 'Operator';
  const person = department === 'CUTTING' ? order.cutting_man : order.operator;

  return (
    <View style={styles.departmentRow}>
      <PersonLine label={label} person={person} />
      <View style={styles.departmentAction}>
        <ProductionStatusBadge status={departmentStatus(order, department)} />
        {canAct ? <CompleteButton order={order} department={department} /> : null}
      </View>
    </View>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" numberOfLines={1} style={styles.metaValue}>
        {value}
      </ThemedText>
    </View>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const { user, can, hasScope } = useSession();

  // Administrators hold `production.update_status` at scope ALL and may act on
  // either department; employees only on the department they are assigned to.
  // The backend re-checks both cases and answers 403 otherwise.
  const canUpdate = can('production.update_status');
  const adminScope = hasScope('production.update_status', 'ALL');
  const canActOn = (department: DepartmentCode) =>
    canUpdate &&
    (adminScope ||
      (department === 'CUTTING'
        ? order.cutting_man?.id === user?.id
        : order.operator?.id === user?.id));

  const heroImage = order.generated_image ?? order.original_image;
  const images = order.images;

  return (
    <ScrollView contentContainerStyle={styles.scrollContent}>
      <Stack.Screen options={{ title: order.order_number }} />

      <AuthenticatedImage
        src={heroImage}
        version={order.updated_at}
        style={styles.hero}
        contentFit="contain"
        accessibilityLabel={`Order card for ${order.order_number}`}
      />

      <Card style={styles.card}>
        <View style={styles.titleRow}>
          <ThemedText style={styles.orderNumber} numberOfLines={1}>
            {order.order_number}
          </ThemedText>
          <OverallStatusBadge status={order.overall_status} />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {order.image_count} image{order.image_count === 1 ? '' : 's'} · created{' '}
          {formatDate(order.created_at)}
        </ThemedText>
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Production status</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Each department is credited separately. Only the assigned employee (or
          an administrator) can complete a department.
        </ThemedText>
        <DepartmentBlock
          order={order}
          department="CUTTING"
          canAct={canActOn('CUTTING')}
        />
        <DepartmentBlock
          order={order}
          department="OPERATOR"
          canAct={canActOn('OPERATOR')}
        />
      </Card>

      {images.length > 1 ? (
        <Card style={styles.card}>
          <ThemedText type="smallBold">Images</ThemedText>
          {images.map((image) => (
            <View key={image.id} style={styles.imageRow}>
              <AuthenticatedImage
                src={image.generated_image ?? image.original_image}
                style={styles.imageThumb}
                accessibilityLabel={`${order.order_number} image ${image.position + 1}`}
              />
              <View style={styles.imageInfo}>
                <ThemedText type="small" numberOfLines={1}>
                  {image.original_filename || `Image ${image.position + 1}`}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  Position {image.position + 1} · {formatDate(image.created_at)}
                </ThemedText>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={styles.card}>
        <ThemedText type="smallBold">Details</ThemedText>
        <MetaRow
          label="Created by"
          value={order.created_by?.full_name ?? '—'}
        />
        <MetaRow label="Created" value={formatDate(order.created_at)} />
        <MetaRow label="Last updated" value={formatDate(order.updated_at)} />
        <MetaRow
          label="Cutting status"
          value={humanize(order.cutting_status)}
        />
        <MetaRow
          label="Operator status"
          value={humanize(order.operator_status)}
        />
        <MetaRow label="Task" value={order.task ?? '—'} />
      </Card>
    </ScrollView>
  );
}

/**
 * Order detail — read view plus per-department completion.
 *
 * The record is fetched through `GET /orders/{id}/`, which already respects the
 * caller's order scope: an order outside it answers 404, rendered as a
 * not-found state rather than an empty screen.
 */
export default function OrderDetailsScreen() {
  const params = useLocalSearchParams();
  const rawId = params.id;
  const orderId = Array.isArray(rawId) ? rawId[0] : rawId;
  const query = useOrder(orderId);

  if (query.isPending) {
    return (
      <>
        <Stack.Screen options={{ title: 'Order' }} />
        <LoadingView label="Loading order…" />
      </>
    );
  }

  if (query.isError || !query.data) {
    return (
      <>
        <Stack.Screen options={{ title: 'Order' }} />
        <StateView
          title="Could not load this order"
          description={
            query.isError
              ? errorMessage(query.error)
              : 'The order no longer exists or is outside your access scope.'
          }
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

  return <OrderDetails order={query.data} />;
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  hero: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Spacing.three,
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  orderNumber: {
    flex: 1,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  departmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.35)',
    padding: Spacing.three,
  },
  departmentInfo: {
    flex: 1,
    gap: 2,
  },
  departmentAction: {
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  imageThumb: {
    width: 56,
    height: 56,
    borderRadius: Spacing.two,
  },
  imageInfo: {
    flex: 1,
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  metaValue: {
    flex: 1,
    textAlign: 'right',
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
});

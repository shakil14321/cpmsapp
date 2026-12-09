import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { AuthenticatedImage } from '@/components/shared/authenticated-image';
import {
  OverallStatusBadge,
  ProductionStatusBadge,
} from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { AssignOrderDialog } from '@/features/orders/components/assign-order-dialog';
import { OrderActivity } from '@/features/orders/components/order-activity';
import { StatusUpdateDialog } from '@/features/orders/components/status-dialog';
import {
  useAddOrderImages,
  useDeleteOrderImage,
  useOrder,
  useReplaceOrderImage,
  useUpdateOrder,
} from '@/features/orders/hooks';
import { downloadAuthenticatedMedia } from '@/features/orders/api';
import { ORDER_NUMBER_MAX_LENGTH, ORDER_NUMBER_PATTERN } from '@/features/orders/batch';
import { toUploadFile } from '@/features/orders/upload';
import type { Order, OrderImage, UploadFile } from '@/features/orders/types';
import { departmentStatus, myDepartments } from '@/features/orders/utils';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import type { DepartmentCode } from '@/lib/api/types';
import { formatDate, humanize } from '@/lib/utils/format';

function PersonLine({
  label,
  person,
  status,
  canAssign,
  canAct,
  onAssign,
  onStatus,
}: {
  label: string;
  person: Order['cutting_man'];
  status: ReturnType<typeof departmentStatus>;
  canAssign: boolean;
  canAct: boolean;
  onAssign: () => void;
  onStatus: () => void;
}) {
  return (
    <View style={styles.departmentRow}>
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
        <ProductionStatusBadge status={status} />
      </View>
      <View style={styles.departmentActions}>
        {canAssign ? (
          <Button
            label={person ? 'Reassign' : 'Assign'}
            variant="secondary"
            onPress={onAssign}
          />
        ) : null}
        {canAct && person ? (
          <Button label="Update status" onPress={onStatus} />
        ) : null}
      </View>
    </View>
  );
}

function ImageTile({
  image,
  orderNumber,
  canEdit,
  canDelete,
  onReplace,
  onDelete,
}: {
  image: OrderImage;
  orderNumber: string;
  canEdit: boolean;
  canDelete: boolean;
  onReplace: () => void;
  onDelete: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const save = async (kind: 'original' | 'generated') => {
    const url = kind === 'original' ? image.original_image : image.generated_image;
    if (!url) return;
    setBusy(true);
    try {
      const filename = `${orderNumber}-${image.position + 1}-${kind}.png`;
      const local = await downloadAuthenticatedMedia(url, filename);
      await Share.share({
        url: local,
        message: `Downloaded ${filename}`,
        title: filename,
      });
    } catch (error) {
      Alert.alert('Could not save image', errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.imageCard}>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        Image {image.position + 1}
        {image.original_filename ? ` · ${image.original_filename}` : ''}
      </ThemedText>
      <View style={styles.imagePair}>
        <View style={styles.imageColumn}>
          <AuthenticatedImage
            src={image.original_image}
            version={image.updated_at}
            style={styles.imageThumbWide}
            contentFit="contain"
            accessibilityLabel={`Original image ${image.position + 1} for ${orderNumber}`}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Original
          </ThemedText>
          <Button
            label={busy ? 'Saving…' : 'Save'}
            variant="ghost"
            disabled={!image.original_image || busy}
            onPress={() => void save('original')}
          />
        </View>
        <View style={styles.imageColumn}>
          <AuthenticatedImage
            src={image.generated_image}
            version={image.updated_at}
            style={styles.imageThumbWide}
            contentFit="contain"
            accessibilityLabel={`Generated image ${image.position + 1} for ${orderNumber}`}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Generated
          </ThemedText>
          <Button
            label={busy ? 'Saving…' : 'Save'}
            variant="ghost"
            disabled={!image.generated_image || busy}
            onPress={() => void save('generated')}
          />
        </View>
      </View>
      {canEdit ? (
        <View style={styles.imageActions}>
          <Button label="Replace" variant="secondary" onPress={onReplace} />
          {canDelete ? (
            <Button label="Delete" variant="danger" onPress={onDelete} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const { user, can, hasScope } = useSession();
  const addImages = useAddOrderImages(order.id);
  const replaceImage = useReplaceOrderImage(order.id);
  const deleteImage = useDeleteOrderImage(order.id);

  const [assignDept, setAssignDept] = useState<DepartmentCode | null>(null);
  const [statusDept, setStatusDept] = useState<DepartmentCode | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const canUpdate = can('production.update_status');
  const adminScope = hasScope('production.update_status', 'ALL');
  const canActOn = (department: DepartmentCode) =>
    canUpdate &&
    (adminScope ||
      (department === 'CUTTING'
        ? order.cutting_man?.id === user?.id
        : order.operator?.id === user?.id));
  const canAssign = can('orders.assign_order');
  const canEdit = can('orders.edit_order');
  const assigned = myDepartments(order, user?.id);

  const images: OrderImage[] =
    order.images.length > 0
      ? order.images
      : order.original_image
        ? [
            {
              id: 'legacy',
              position: 0,
              original_filename: '',
              original_image: order.original_image,
              generated_image: order.generated_image,
              created_at: order.created_at,
              updated_at: order.updated_at,
            },
          ]
        : [];

  const pickImages = async (mode: 'add' | 'replace', imageId?: string) => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission required', 'Allow photo access to manage order images.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: mode === 'add',
      selectionLimit: mode === 'add' ? 20 : 1,
      quality: 1,
    });
    if (result.canceled || result.assets.length === 0) return;
    const files = result.assets.map(toUploadFile);

    if (mode === 'replace' && imageId) {
      replaceImage.mutate(
        { imageId, file: files[0]! },
        {
          onSuccess: () => Alert.alert('Image replaced', 'Its card was regenerated.'),
          onError: (error) => Alert.alert('Could not replace image', errorSummary(error)),
        },
      );
      return;
    }

    addImages.mutate(files, {
      onSuccess: () =>
        Alert.alert(
          'Images added',
          `${files.length} image${files.length === 1 ? '' : 's'} added to this order.`,
        ),
      onError: (error) => Alert.alert('Could not add images', errorSummary(error)),
    });
  };

  const confirmDelete = (image: OrderImage) => {
    Alert.alert(
      'Delete this image?',
      'The generated card and its original are removed from this order. The last remaining image cannot be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            deleteImage.mutate(image.id, {
              onSuccess: () => Alert.alert('Image deleted', 'The order was updated.'),
              onError: (error) => Alert.alert('Could not delete image', errorSummary(error)),
            }),
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: order.order_number }} />

      <AuthenticatedImage
        src={order.generated_image ?? order.original_image}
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
          {formatDate(order.created_at)} by {order.created_by?.full_name ?? '—'}
        </ThemedText>
        {canEdit ? (
          <Button
            label="Edit order number / first image"
            variant="secondary"
            onPress={() => setEditOpen(true)}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <View style={styles.sectionHeader}>
          <ThemedText type="smallBold">Order images</ThemedText>
          {canEdit ? (
            <Button label="Add images" variant="secondary" onPress={() => void pickImages('add')} />
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Served through permission-checked endpoints. Each generated card is
          downloadable on its own.
        </ThemedText>
        {images.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            This order has no images.
          </ThemedText>
        ) : (
          images.map((image) => (
            <ImageTile
              key={image.id}
              image={image}
              orderNumber={order.order_number}
              canEdit={canEdit && image.id !== 'legacy'}
              canDelete={canEdit && images.length > 1 && image.id !== 'legacy'}
              onReplace={() => void pickImages('replace', image.id)}
              onDelete={() => confirmDelete(image)}
            />
          ))
        )}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Assignments & department status</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Each department advances independently; the overall status is derived
          from both. Reassignment keeps the department status and credit.
        </ThemedText>
        <PersonLine
          label="Cutting Man"
          person={order.cutting_man}
          status={departmentStatus(order, 'CUTTING')}
          canAssign={canAssign}
          canAct={canActOn('CUTTING')}
          onAssign={() => setAssignDept('CUTTING')}
          onStatus={() => setStatusDept('CUTTING')}
        />
        <PersonLine
          label="Operator"
          person={order.operator}
          status={departmentStatus(order, 'OPERATOR')}
          canAssign={canAssign}
          canAct={canActOn('OPERATOR')}
          onAssign={() => setAssignDept('OPERATOR')}
          onStatus={() => setStatusDept('OPERATOR')}
        />
        {!canAssign && assigned.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            You have read-only access to this order. Status changes and
            reassignment are restricted to the assigned employee and
            administrators.
          </ThemedText>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Activity</ThemedText>
        <OrderActivity orderId={order.id} />
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Details</ThemedText>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Created</ThemedText>
          <ThemedText type="smallBold">{formatDate(order.created_at)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Last updated</ThemedText>
          <ThemedText type="smallBold">{formatDate(order.updated_at)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Cutting status</ThemedText>
          <ThemedText type="smallBold">{humanize(order.cutting_status)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Operator status</ThemedText>
          <ThemedText type="smallBold">{humanize(order.operator_status)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">Task</ThemedText>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.metaValue}>
            {order.task ?? '—'}
          </ThemedText>
        </View>
      </Card>

      {assignDept ? (
        <AssignOrderDialog
          visible
          onClose={() => setAssignDept(null)}
          orderId={order.id}
          orderNumber={order.order_number}
          department={assignDept}
          current={assignDept === 'CUTTING' ? order.cutting_man : order.operator}
        />
      ) : null}

      {statusDept ? (
        <StatusUpdateDialog
          visible
          onClose={() => setStatusDept(null)}
          order={order}
          department={statusDept}
        />
      ) : null}

      <EditOrderSheet
        key={editOpen ? 'open' : 'closed'}
        visible={editOpen}
        order={order}
        onClose={() => setEditOpen(false)}
      />
    </ScrollView>
  );
}

type EditOrderSheetProps = {
  visible: boolean;
  order: Order;
  onClose: () => void;
};

/**
 * Edit sheet for the order number and first image.
 *
 * Mounted when the sheet opens so the draft starts from the current record
 * without a state-resetting effect; closing remounts it clean.
 */
function EditOrderSheet({ visible, order, onClose }: EditOrderSheetProps) {
  const theme = useTheme();
  const update = useUpdateOrder(order.id);
  const [number, setNumber] = useState(order.order_number);
  const [replacement, setReplacement] = useState<UploadFile | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const saveEdit = () => {
    setEditError(null);
    const trimmed = number.trim();
    if (!trimmed) {
      setEditError('Order number is required.');
      return;
    }
    if (
      trimmed.length > ORDER_NUMBER_MAX_LENGTH ||
      !ORDER_NUMBER_PATTERN.test(trimmed)
    ) {
      setEditError(
        'Use letters, digits, spaces, hyphens or underscores, starting with a letter or digit (max 64 characters).',
      );
      return;
    }
    update.mutate(
      {
        order_number: trimmed,
        ...(replacement ? { original_image: replacement } : {}),
      },
      {
        onSuccess: () => {
          onClose();
          Alert.alert(
            'Order updated',
            replacement
              ? 'The first image was replaced and its card regenerated.'
              : 'The order number was updated and every generated card regenerated.',
          );
        },
        onError: (error) => setEditError(errorSummary(error)),
      },
    );
  };

  const chooseReplacement = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 1,
    });
    if (result.canceled || result.assets.length === 0) return;
    setReplacement(toUploadFile(result.assets[0]!));
  };

  return (
    <ModalSheet
      visible={visible}
      title="Edit order"
      description="Replacing the first image regenerates its card. Statuses are never edited here."
      onClose={onClose}
      footer={
        <>
          {editError ? (
            <ThemedText type="small" style={styles.error}>
              {editError}
            </ThemedText>
          ) : null}
          <Button
            label={update.isPending ? 'Saving…' : 'Save changes'}
            loading={update.isPending}
            onPress={saveEdit}
          />
        </>
      }
    >
      <TextField
        label="Order number"
        value={number}
        onChangeText={setNumber}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Button
        label={replacement ? `Selected: ${replacement.name}` : 'Choose replacement first image'}
        variant="secondary"
        onPress={() => void chooseReplacement()}
      />
      {replacement ? (
        <Pressable onPress={() => setReplacement(null)} accessibilityRole="button">
          <ThemedText type="small" style={[styles.error, { color: theme.textSecondary }]}>
            Remove selected replacement
          </ThemedText>
        </Pressable>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary">
        Changing the number regenerates every card. Adding images extends this
        same order and never creates another one.
      </ThemedText>
    </ModalSheet>
  );
}

/**
 * Order detail — read view plus image, assignment, status and activity actions.
 *
 * The record is fetched through `GET /orders/{id}/`, which already respects the
 * caller's scope: an order outside it answers 404, rendered as a not-found state.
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
  content: {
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  departmentRow: {
    gap: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.35)',
    padding: Spacing.three,
  },
  departmentInfo: {
    gap: 2,
  },
  departmentActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  imageCard: {
    gap: Spacing.two,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.35)',
    padding: Spacing.two,
  },
  imagePair: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  imageColumn: {
    flex: 1,
    gap: Spacing.one,
  },
  imageThumbWide: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Spacing.two,
  },
  imageActions: {
    flexDirection: 'row',
    gap: Spacing.two,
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
  error: {
    color: '#DC2626',
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
});

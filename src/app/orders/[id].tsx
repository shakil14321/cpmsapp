import * as ImagePicker from 'expo-image-picker';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  ScrollView,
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
import { saveImageToGallery } from '@/features/orders/save-image';
import { ORDER_NUMBER_MAX_LENGTH, ORDER_NUMBER_PATTERN } from '@/features/orders/batch';
import { toUploadFile } from '@/features/orders/upload';
import type { Order, OrderImage, UploadFile } from '@/features/orders/types';
import { departmentStatus, myDepartments } from '@/features/orders/utils';
import { enumLabel } from '@/i18n/labels';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import type { DepartmentCode } from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/utils/format';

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
  const { t } = useTranslation();
  return (
    <View style={styles.departmentRow}>
      <View style={styles.departmentInfo}>
        <ThemedText type="small" themeColor="textSecondary">
          {label}
        </ThemedText>
        <ThemedText type="smallBold" numberOfLines={1}>
          {person ? person.full_name : t('orders:details.unassigned')}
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
            label={
              person ? t('orders:details.reassign') : t('orders:details.assign')
            }
            variant="secondary"
            onPress={onAssign}
          />
        ) : null}
        {canAct && person ? (
          <Button label={t('orders:details.updateStatus')} onPress={onStatus} />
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
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const save = async (kind: 'original' | 'generated') => {
    const url = kind === 'original' ? image.original_image : image.generated_image;
    if (!url) return;
    setBusy(true);
    try {
      const filename = `${orderNumber}-${image.position + 1}-${kind}.png`;
      const local = await downloadAuthenticatedMedia(url, filename);
      const outcome = await saveImageToGallery(local, filename);
      if (outcome === 'denied') {
        Alert.alert(
          t('orders:details.mobile.permissionTitle'),
          t('orders:details.mobile.permissionBody'),
        );
        return;
      }
      if (outcome === 'saved') {
        Alert.alert(
          t('orders:details.mobile.downloadedFile', { filename }),
        );
      }
    } catch (error) {
      Alert.alert(
        t('orders:details.mobile.couldNotSaveImage'),
        errorMessage(error),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.imageCard}>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {t('orders:details.imageLabel', { index: image.position + 1 })}
        {image.original_filename ? ` · ${image.original_filename}` : ''}
      </ThemedText>
      <View style={styles.imagePair}>
        <View style={styles.imageColumn}>
          <AuthenticatedImage
            src={image.original_image}
            version={image.updated_at}
            style={styles.imageThumbWide}
            contentFit="contain"
            accessibilityLabel={t('orders:details.originalAlt', {
              index: image.position + 1,
              number: orderNumber,
            })}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.original')}
          </ThemedText>
          <Button
            label={
              busy
                ? t('orders:details.mobile.savingImage')
                : t('common:actions.save')
            }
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
            accessibilityLabel={t('orders:details.generatedAlt', {
              index: image.position + 1,
              number: orderNumber,
            })}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.generated')}
          </ThemedText>
          <Button
            label={
              busy
                ? t('orders:details.mobile.savingImage')
                : t('common:actions.save')
            }
            variant="ghost"
            disabled={!image.generated_image || busy}
            onPress={() => void save('generated')}
          />
        </View>
      </View>
      {canEdit ? (
        <View style={styles.imageActions}>
          <Button
            label={t('orders:details.mobile.replace')}
            variant="secondary"
            onPress={onReplace}
          />
          {canDelete ? (
            <Button
              label={t('common:actions.delete')}
              variant="danger"
              onPress={onDelete}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function OrderDetails({ order }: { order: Order }) {
  const { t } = useTranslation();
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
      Alert.alert(
        t('orders:details.mobile.permissionTitle'),
        t('orders:details.mobile.permissionBody'),
      );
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
          onSuccess: () =>
            Alert.alert(
              t('orders:details.mobile.imageReplacedTitle'),
              t('orders:details.mobile.imageReplacedBody'),
            ),
          onError: (error) =>
            Alert.alert(
              t('orders:details.mobile.couldNotReplaceImage'),
              errorSummary(error),
            ),
        },
      );
      return;
    }

    addImages.mutate(files, {
      onSuccess: () =>
        Alert.alert(
          t('orders:details.mobile.imagesAddedTitle'),
          t('orders:details.mobile.imagesAddedBody', {
            count: files.length,
            formatted: formatNumber(files.length),
          }),
        ),
      onError: (error) =>
        Alert.alert(
          t('orders:details.mobile.couldNotAddImages'),
          errorSummary(error),
        ),
    });
  };

  const confirmDelete = (image: OrderImage) => {
    Alert.alert(
      t('orders:details.mobile.deleteImageTitle'),
      t('orders:details.mobile.deleteImageBody'),
      [
        { text: t('common:actions.cancel'), style: 'cancel' },
        {
          text: t('common:actions.delete'),
          style: 'destructive',
          onPress: () =>
            deleteImage.mutate(image.id, {
              onSuccess: () =>
                Alert.alert(
                  t('orders:details.mobile.imageDeletedTitle'),
                  t('orders:details.mobile.imageDeletedBody'),
                ),
              onError: (error) =>
                Alert.alert(
                  t('orders:details.mobile.couldNotDeleteImage'),
                  errorSummary(error),
                ),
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
        accessibilityLabel={t('orders:orderCardA11y', {
          number: order.order_number,
        })}
      />

      <Card style={styles.card}>
        <View style={styles.titleRow}>
          <ThemedText style={styles.orderNumber} numberOfLines={1}>
            {order.order_number}
          </ThemedText>
          <OverallStatusBadge status={order.overall_status} />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:details.mobile.summary', {
            count: order.image_count,
            formatted: formatNumber(order.image_count),
            date: formatDate(order.created_at),
            name: order.created_by?.full_name ?? '—',
          })}
        </ThemedText>
        {canEdit ? (
          <Button
            label={t('orders:details.mobile.editOrderButton')}
            variant="secondary"
            onPress={() => setEditOpen(true)}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <View style={styles.sectionHeader}>
          <ThemedText type="smallBold">{t('orders:details.imagesTitle')}</ThemedText>
          {canEdit ? (
            <Button
              label={t('orders:details.addImages')}
              variant="secondary"
              onPress={() => void pickImages('add')}
            />
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:details.mobile.imagesDescription')}
        </ThemedText>
        {images.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.noImages')}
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
        <ThemedText type="smallBold">{t('orders:details.assignmentsTitle')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:details.mobile.assignmentsDescriptionMobile')}
        </ThemedText>
        <PersonLine
          label={t('orders:details.cuttingMan')}
          person={order.cutting_man}
          status={departmentStatus(order, 'CUTTING')}
          canAssign={canAssign}
          canAct={canActOn('CUTTING')}
          onAssign={() => setAssignDept('CUTTING')}
          onStatus={() => setStatusDept('CUTTING')}
        />
        <PersonLine
          label={t('orders:details.operator')}
          person={order.operator}
          status={departmentStatus(order, 'OPERATOR')}
          canAssign={canAssign}
          canAct={canActOn('OPERATOR')}
          onAssign={() => setAssignDept('OPERATOR')}
          onStatus={() => setStatusDept('OPERATOR')}
        />
        {!canAssign && assigned.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.readOnly')}
          </ThemedText>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">{t('orders:details.mobile.activity')}</ThemedText>
        <OrderActivity orderId={order.id} />
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">
          {t('orders:details.mobile.detailsSection')}
        </ThemedText>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.mobile.createdLabel')}
          </ThemedText>
          <ThemedText type="smallBold">{formatDate(order.created_at)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.mobile.lastUpdated')}
          </ThemedText>
          <ThemedText type="smallBold">{formatDate(order.updated_at)}</ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.mobile.cuttingStatusLabel')}
          </ThemedText>
          <ThemedText type="smallBold">
            {enumLabel('production', order.cutting_status)}
          </ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.mobile.operatorStatusLabel')}
          </ThemedText>
          <ThemedText type="smallBold">
            {enumLabel('production', order.operator_status)}
          </ThemedText>
        </View>
        <View style={styles.metaRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('orders:details.mobile.taskLabel')}
          </ThemedText>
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
  const { t } = useTranslation();
  const theme = useTheme();
  const update = useUpdateOrder(order.id);
  const [number, setNumber] = useState(order.order_number);
  const [replacement, setReplacement] = useState<UploadFile | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const saveEdit = () => {
    setEditError(null);
    const trimmed = number.trim();
    if (!trimmed) {
      setEditError(t('validation:orderNumberRequired'));
      return;
    }
    if (
      trimmed.length > ORDER_NUMBER_MAX_LENGTH ||
      !ORDER_NUMBER_PATTERN.test(trimmed)
    ) {
      setEditError(
        `${t('validation:orderNumberPattern')} ${t('orders:details.orderNumberMax')}`,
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
            t('orders:details.mobile.orderUpdatedTitle'),
            replacement
              ? t('orders:details.mobile.firstImageReplacedBody')
              : t('orders:details.mobile.orderNumberUpdatedBody'),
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
      title={t('orders:details.editTitle')}
      description={t('orders:details.mobile.editDescriptionMobile')}
      onClose={onClose}
      footer={
        <>
          {editError ? (
            <ThemedText type="small" style={styles.error}>
              {editError}
            </ThemedText>
          ) : null}
          <Button
            label={
              update.isPending
                ? t('orders:details.saving')
                : t('orders:details.saveChanges')
            }
            loading={update.isPending}
            onPress={saveEdit}
          />
        </>
      }
    >
      <TextField
        label={t('orders:createPage.orderNumber')}
        value={number}
        onChangeText={setNumber}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <Button
        label={
          replacement
            ? t('orders:details.mobile.selectedReplacement', {
                name: replacement.name,
              })
            : t('orders:details.mobile.chooseReplacement')
        }
        variant="secondary"
        onPress={() => void chooseReplacement()}
      />
      {replacement ? (
        <Pressable onPress={() => setReplacement(null)} accessibilityRole="button">
          <ThemedText type="small" style={[styles.error, { color: theme.textSecondary }]}>
            {t('orders:details.mobile.removeReplacement')}
          </ThemedText>
        </Pressable>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary">
        {t('orders:details.mobile.editNumberNote')}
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
  const { t } = useTranslation();
  const params = useLocalSearchParams();
  const rawId = params.id;
  const orderId = Array.isArray(rawId) ? rawId[0] : rawId;
  const query = useOrder(orderId);

  if (query.isPending) {
    return (
      <>
        <Stack.Screen options={{ title: t('navigation:screenTitles.order') }} />
        <LoadingView label={t('orders:details.loading')} />
      </>
    );
  }

  if (query.isError || !query.data) {
    return (
      <>
        <Stack.Screen options={{ title: t('navigation:screenTitles.order') }} />
        <StateView
          title={t('orders:details.loadError')}
          description={
            query.isError
              ? errorMessage(query.error)
              : t('orders:details.mobile.notFoundDescription')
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

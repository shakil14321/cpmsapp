import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useAssigneeOptions } from '@/features/employees/hooks';
import type { Employee } from '@/features/employees/types';
import {
  MAX_ORDER_IMAGES,
  ORDER_NUMBER_MAX_LENGTH,
  ORDER_NUMBER_PATTERN,
  draftOrderNumber,
  imageAssetError,
  validateBatchOrderNumbers,
} from '@/features/orders/batch';
import {
  useCreateBatchOrders,
  useCreateCombinedOrder,
  useCreateOrder,
  usePreviewOrderCard,
} from '@/features/orders/hooks';
import type { CreationMode, UploadFile } from '@/features/orders/types';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api/errors';
import type { DepartmentCode } from '@/lib/api/types';

const MODES: { value: CreationMode; label: string; description: string }[] = [
  {
    value: 'single',
    label: 'Single',
    description: 'One image creates one order.',
  },
  {
    value: 'separate',
    label: 'Separate',
    description:
      'Each image becomes its own order. All of them are grouped under one task.',
  },
  {
    value: 'combined',
    label: 'Combined',
    description: 'Every image you attach belongs to a single order.',
  },
];

interface DraftImage {
  key: string;
  asset: ImagePicker.ImagePickerAsset;
}

function extensionOf(value: string): string {
  const match = /\.([A-Za-z0-9]+)$/.exec(value);
  return match?.[1]?.toLowerCase() ?? 'jpg';
}

function mimeFor(extension: string): string {
  if (extension === 'png') return 'image/png';
  if (extension === 'webp') return 'image/webp';
  return 'image/jpeg';
}

/** Convert a picked asset into the multipart file part the backend expects. */
function toUploadFile(asset: ImagePicker.ImagePickerAsset): UploadFile {
  const name =
    asset.fileName ?? `order-card-${Date.now()}.${extensionOf(asset.uri)}`;
  const type = asset.mimeType ?? mimeFor(extensionOf(name));
  // iOS returns `ph://` URIs from some providers; the picker's cached copy is
  // what can actually be uploaded.
  return { uri: asset.uri, name, type };
}

function ModeChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label} mode`}
      style={[
        styles.modeChip,
        {
          backgroundColor: active
            ? theme.backgroundSelected
            : theme.backgroundElement,
        },
      ]}
    >
      <ThemedText type="smallBold" themeColor={active ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * One employee selector.
 *
 * React Native has no native select, so the options open in a sheet. The list is
 * already filtered to active members of the department by `useAssigneeOptions`;
 * the backend still validates the assignment on submit.
 */
function AssigneePicker({
  label,
  department,
  value,
  options,
  isLoading,
  loadFailed,
  onChange,
}: {
  label: string;
  department: DepartmentCode;
  value: string | null;
  options: Employee[];
  isLoading: boolean;
  loadFailed: boolean;
  onChange: (employeeId: string) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((employee) => employee.id === value) ?? null;

  return (
    <View style={styles.field}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {label}
      </ThemedText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Select ${label.toLowerCase()}`}
        style={[
          styles.select,
          { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
        ]}
      >
        <ThemedText type="small" themeColor={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
          {selected
            ? `${selected.full_name} · ${selected.employee_code}`
            : 'Select an employee'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          ▾
        </ThemedText>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.background }]}>
            <ThemedText type="smallBold">
              {label} · {department === 'CUTTING' ? 'Cutting' : 'Operator'}
            </ThemedText>

            {isLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator />
              </View>
            ) : loadFailed ? (
              <ThemedText type="small" themeColor="textSecondary">
                Your account cannot list employees, so assignees cannot be
                chosen here.
              </ThemedText>
            ) : options.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                No active employee is a member of this department.
              </ThemedText>
            ) : (
              <ScrollView style={styles.modalList}>
                {options.map((employee) => (
                  <Pressable
                    key={employee.id}
                    onPress={() => {
                      onChange(employee.id);
                      setOpen(false);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Assign ${employee.full_name}`}
                    style={[
                      styles.optionRow,
                      employee.id === value && styles.optionRowSelected,
                    ]}
                  >
                    <ThemedText type="small">{employee.full_name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {employee.employee_code}
                    </ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <Button
              label="Close"
              variant="secondary"
              onPress={() => setOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

/**
 * Order creation — the three modes the backend exposes.
 *
 * `single` posts one image to `/orders/`, `separate` posts N images to
 * `/orders/batch/` (one task, one order per image) and `combined` posts N
 * images to `/orders/combined/` (one order). Order numbers, statuses and the
 * generated card are all produced server-side; the form only collects input.
 */
export default function NewOrderScreen() {
  const theme = useTheme();
  const { can } = useSession();

  const [mode, setMode] = useState<CreationMode>('single');
  const [baseNumber, setBaseNumber] = useState('');
  /** Per-image numbers, or null while they still derive from the base. */
  const [rowNumbers, setRowNumbers] = useState<string[] | null>(null);
  const [images, setImages] = useState<DraftImage[]>([]);
  const [cuttingManId, setCuttingManId] = useState<string | null>(null);
  const [operatorId, setOperatorId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUri, setPreviewUri] = useState<string | null>(null);

  const canViewEmployees = can('employees.view_employee');
  const cuttingOptions = useAssigneeOptions('CUTTING', canViewEmployees);
  const operatorOptions = useAssigneeOptions('OPERATOR', canViewEmployees);

  const createSingle = useCreateOrder();
  const createBatch = useCreateBatchOrders();
  const createCombined = useCreateCombinedOrder();
  const preview = usePreviewOrderCard();
  const pending =
    createSingle.isPending || createBatch.isPending || createCombined.isPending;

  const numbers =
    rowNumbers ?? images.map((_, index) => draftOrderNumber(baseNumber, index));
  const issues: Record<number, string> =
    mode === 'separate' ? validateBatchOrderNumbers(numbers) : {};

  const leaveForm = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/orders' as Href);
  };

  const changeMode = (next: CreationMode) => {
    setMode(next);
    setSubmitted(false);
    setFormError(null);
    if (next === 'single') {
      setImages((current) => current.slice(0, 1));
      setRowNumbers(null);
    }
  };

  const updateNumber = (index: number, value: string) => {
    setRowNumbers((current) => {
      const base =
        current ?? images.map((_, i) => draftOrderNumber(baseNumber, i));
      const next = [...base];
      next[index] = value;
      return next;
    });
  };

  const removeImage = (index: number) => {
    setImages((current) => current.filter((_, i) => i !== index));
    setRowNumbers((current) =>
      current ? current.filter((_, i) => i !== index) : current,
    );
  };

  const pickImages = async () => {
    const remaining = MAX_ORDER_IMAGES - images.length;
    if (remaining <= 0) {
      Alert.alert(
        'Image limit reached',
        `One submission can include at most ${MAX_ORDER_IMAGES} images.`,
      );
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Permission required',
        'Allow photo access so order card images can be attached.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: mode !== 'single',
      selectionLimit: mode === 'single' ? 1 : remaining,
      quality: 1,
    });
    if (result.canceled) return;

    const accepted: DraftImage[] = [];
    let rejection: string | null = null;
    for (const asset of result.assets) {
      const problem = imageAssetError(asset);
      if (problem) {
        rejection ??= problem;
        continue;
      }
      accepted.push({
        key: `${asset.uri}-${Date.now()}-${accepted.length}`,
        asset,
      });
    }

    if (accepted.length === 0) {
      setFormError(rejection ?? 'The selected images could not be used.');
      return;
    }

    setFormError(rejection);
    setImages((current) =>
      mode === 'single'
        ? accepted.slice(0, 1)
        : [...current, ...accepted].slice(0, MAX_ORDER_IMAGES),
    );
  };

  /**
   * Render a card preview for the current inputs without creating anything.
   *
   * The preview endpoint accepts a single original image, so the first attached
   * image is used; it is the only meaningful preview for a multi-image order.
   */
  const openPreview = () => {
    setFormError(null);
    const base = baseNumber.trim();
    if (!base || images.length === 0) {
      setFormError('Enter an order number and attach at least one image first.');
      return;
    }
    if (!cuttingManId || !operatorId) {
      setFormError('Select both a cutting man and an operator to preview the card.');
      return;
    }
    preview.mutate(
      {
        order_number: base,
        original_image: toUploadFile(images[0].asset),
        cutting_man: cuttingManId,
        operator: operatorId,
      },
      {
        onSuccess: (uri) => {
          setPreviewUri(`${uri}?t=${Date.now()}`);
          setPreviewOpen(true);
        },
        onError: (error) => setFormError(errorMessage(error)),
      },
    );
  };

  const submit = () => {
    setFormError(null);
    setSubmitted(true);

    const base = baseNumber.trim();
    if (!base) {
      setFormError('Order number is required.');
      return;
    }
    if (base.length > ORDER_NUMBER_MAX_LENGTH || !ORDER_NUMBER_PATTERN.test(base)) {
      setFormError(
        'Use letters, digits, spaces, hyphens or underscores, starting with a letter or digit (max 64 characters).',
      );
      return;
    }
    if (images.length === 0) {
      setFormError('Attach at least one order card image.');
      return;
    }
    if (!cuttingManId || !operatorId) {
      setFormError('Select both a cutting man and an operator.');
      return;
    }

    if (mode === 'single') {
      createSingle.mutate(
        {
          order_number: base,
          original_image: toUploadFile(images[0].asset),
          cutting_man: cuttingManId,
          operator: operatorId,
        },
        {
          onSuccess: (order) => router.replace(`/orders/${order.id}` as Href),
          onError: (error) => setFormError(errorMessage(error)),
        },
      );
      return;
    }

    if (mode === 'combined') {
      createCombined.mutate(
        {
          order_number: base,
          images: images.map((image) => toUploadFile(image.asset)),
          cutting_man: cuttingManId,
          operator: operatorId,
        },
        {
          onSuccess: (order) => router.replace(`/orders/${order.id}` as Href),
          onError: (error) => setFormError(errorMessage(error)),
        },
      );
      return;
    }

    if (Object.keys(issues).length > 0) {
      setFormError('Fix the highlighted order numbers.');
      return;
    }

    createBatch.mutate(
      {
        order_numbers: numbers.map((number) => number.trim()),
        images: images.map((image) => toUploadFile(image.asset)),
        cutting_man: cuttingManId,
        operator: operatorId,
      },
      {
        onSuccess: (result) => {
          const created = result.orders.length;
          const failed = result.failures.length;
          if (failed > 0) {
            const detail = result.failures
              .slice(0, 5)
              .map((failure) => `${failure.order_number}: ${failure.detail}`)
              .join('\n');
            Alert.alert(
              `${created} of ${created + failed} orders created`,
              detail,
              [{ text: 'OK', onPress: leaveForm }],
            );
            return;
          }
          Alert.alert(
            'Orders created',
            `${created} order${created === 1 ? '' : 's'} created.`,
            [{ text: 'OK', onPress: leaveForm }],
          );
        },
        onError: (error) => setFormError(errorMessage(error)),
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: 'New order' }} />

      <Card style={styles.card}>
        <ThemedText type="smallBold">Creation mode</ThemedText>
        <View style={styles.modeRow}>
          {MODES.map((option) => (
            <ModeChip
              key={option.value}
              label={option.label}
              active={mode === option.value}
              onPress={() => changeMode(option.value)}
            />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {MODES.find((option) => option.value === mode)?.description}
        </ThemedText>
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Order number</ThemedText>
        <TextField
          label={mode === 'separate' ? 'Base order number' : 'Order number'}
          value={baseNumber}
          onChangeText={setBaseNumber}
          placeholder="ORD-1024"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        {mode === 'separate' ? (
          <ThemedText type="small" themeColor="textSecondary">
            Later images get a numeric suffix automatically. You can edit each
            number below.
          </ThemedText>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.cardTitles}>
            <ThemedText type="smallBold">Card images</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              JPG, PNG or WebP up to 10 MB. {images.length}/
              {MAX_ORDER_IMAGES} attached.
            </ThemedText>
          </View>
          <Button
            label={images.length === 0 ? 'Add' : 'Add more'}
            variant="secondary"
            onPress={() => void pickImages()}
          />
        </View>

        {images.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            No images attached yet. The server renders the order card from the
            original image you attach.
          </ThemedText>
        ) : (
          images.map((image, index) => (
            <View key={image.key} style={styles.imageRow}>
              <View>
                <Image
                  source={{ uri: image.asset.uri }}
                  style={styles.thumb}
                  contentFit="cover"
                  accessibilityLabel={`Selected image ${index + 1}`}
                />
                <Pressable
                  onPress={() => removeImage(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove image ${index + 1}`}
                  hitSlop={8}
                  style={[styles.removeButton, { backgroundColor: theme.background }]}
                >
                  <ThemedText type="small" style={styles.removeText}>
                    ×
                  </ThemedText>
                </Pressable>
              </View>

              {mode === 'separate' ? (
                <View style={styles.imageNumber}>
                  <TextField
                    label={`Order number ${index + 1}`}
                    value={numbers[index] ?? ''}
                    onChangeText={(value) => updateNumber(index, value)}
                    error={submitted ? issues[index] : undefined}
                    autoCapitalize="characters"
                    autoCorrect={false}
                  />
                </View>
              ) : (
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  numberOfLines={1}
                  style={styles.imageName}
                >
                  {image.asset.fileName ?? `Image ${index + 1}`}
                </ThemedText>
              )}
            </View>
          ))
        )}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Assignees</ThemedText>
        {canViewEmployees ? (
          <>
            <AssigneePicker
              label="Cutting man"
              department="CUTTING"
              value={cuttingManId}
              options={cuttingOptions.data ?? []}
              isLoading={cuttingOptions.isPending}
              loadFailed={cuttingOptions.isError}
              onChange={setCuttingManId}
            />
            <AssigneePicker
              label="Operator"
              department="OPERATOR"
              value={operatorId}
              options={operatorOptions.data ?? []}
              isLoading={operatorOptions.isPending}
              loadFailed={operatorOptions.isError}
              onChange={setOperatorId}
            />
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Creating an order requires choosing its assignees, which needs the
            employee list. Your account cannot read employees, so this form
            cannot be completed. Ask an administrator to grant
            {' '}
            <ThemedText type="smallBold">employees.view_employee</ThemedText>.
          </ThemedText>
        )}
      </Card>

      <Button
        label={preview.isPending ? 'Rendering preview…' : 'Preview card'}
        variant="secondary"
        loading={preview.isPending}
        disabled={preview.isPending || images.length === 0 || !canViewEmployees}
        onPress={openPreview}
      />

      {formError ? (
        <View style={styles.alert}>
          <ThemedText type="small" style={styles.alertText}>
            {formError}
          </ThemedText>
        </View>
      ) : null}

      <Button
        label={
          pending
            ? 'Creating…'
            : mode === 'separate'
              ? `Create ${images.length || ''} order${images.length === 1 ? '' : 's'}`.trim()
              : 'Create order'
        }
        loading={pending}
        disabled={pending || !canViewEmployees}
        onPress={submit}
      />

      <ThemedText type="small" themeColor="textSecondary" style={styles.footnote}>
        The backend derives each department status, the overall status and the
        generated card. Numbers already used by an existing order are rejected
        server-side.
      </ThemedText>

      <Modal
        visible={previewOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: theme.background }]}>
            <ThemedText type="smallBold">Order card preview</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Rendered by the server from the first attached image. Nothing has
              been created yet.
            </ThemedText>
            {previewUri ? (
              <Image
                source={{ uri: previewUri }}
                style={styles.previewImage}
                contentFit="contain"
                accessibilityLabel="Generated order card preview"
              />
            ) : null}
            <Button
              label="Close preview"
              variant="secondary"
              onPress={() => setPreviewOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </ScrollView>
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  cardTitles: {
    flex: 1,
    gap: 2,
  },
  modeRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  modeChip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
    alignItems: 'center',
    flex: 1,
  },
  field: {
    gap: Spacing.one,
  },
  select: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: Spacing.two,
  },
  removeButton: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(128,128,128,0.5)',
  },
  removeText: {
    fontSize: 14,
    lineHeight: 16,
  },
  imageName: {
    flex: 1,
  },
  imageNumber: {
    flex: 1,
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
  footnote: {
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  modalSheet: {
    maxHeight: '80%',
    borderTopLeftRadius: Spacing.four,
    borderTopRightRadius: Spacing.four,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalList: {
    maxHeight: 360,
  },
  previewImage: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Spacing.two,
  },
  modalLoading: {
    paddingVertical: Spacing.four,
    alignItems: 'center',
  },
  optionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
  },
  optionRowSelected: {
    backgroundColor: 'rgba(60,135,247,0.14)',
  },
});

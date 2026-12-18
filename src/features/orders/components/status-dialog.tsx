import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChoiceRow } from '@/components/ui/choice-row';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextArea } from '@/components/ui/text-area';
import { useSession } from '@/features/auth/session';
import { enumLabel } from '@/i18n/labels';
import type { DepartmentCode, ProductionStatus } from '@/lib/api/types';
import { errorSummary } from '@/lib/api/errors';

import { useUpdateOrderStatus } from '../hooks';
import type { Order } from '../types';

type StatusUpdateDialogProps = {
  visible: boolean;
  onClose: () => void;
  order: Order;
  department: DepartmentCode;
};

/**
 * Update one department's production status.
 *
 * Sequencing mirrors the backend: operators cannot complete before cutting, and
 * cutting cannot return to pending after the operator completed. Administrators
 * (scope ALL) keep the override.
 */
export function StatusUpdateDialog(props: StatusUpdateDialogProps) {
  // Remount on open so the draft status/note reset without a setState effect.
  return <StatusUpdateDialogBody key={props.visible ? 'open' : 'closed'} {...props} />;
}

function StatusUpdateDialogBody({
  visible,
  onClose,
  order,
  department,
}: StatusUpdateDialogProps) {
  const { t } = useTranslation();
  const statuses: { value: ProductionStatus; label: string }[] = [
    { value: 'PENDING', label: enumLabel('production', 'PENDING') },
    { value: 'COMPLETED', label: enumLabel('production', 'COMPLETED') },
  ];
  const mutation = useUpdateOrderStatus(order.id);
  const { hasScope } = useSession();
  const current =
    department === 'CUTTING' ? order.cutting_status : order.operator_status;
  const [status, setStatus] = useState<ProductionStatus>(current);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const adminScope = hasScope('production.update_status', 'ALL');
  const blockedReason = adminScope
    ? null
    : department === 'OPERATOR' &&
        order.cutting_status !== 'COMPLETED' &&
        status === 'COMPLETED'
      ? t('orders:statusDialog.operatorBlocked')
      : department === 'CUTTING' &&
          order.operator_status === 'COMPLETED' &&
          status === 'PENDING'
        ? t('orders:statusDialog.cuttingBlocked')
        : null;

  const label =
    department === 'CUTTING'
      ? t('orders:statusDialog.mobile.cuttingShort')
      : t('orders:statusDialog.mobile.operatorShort');
  const statusLabel = enumLabel('production', status);

  const submit = () => {
    setError(null);
    mutation.mutate(
      {
        status,
        department,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: () => {
          onClose();
          Alert.alert(
            status === current
              ? t('orders:statusDialog.mobile.unchangedTitle')
              : t('orders:statusDialog.mobile.updatedTitle'),
            status === current
              ? t('orders:statusDialog.mobile.unchangedBody')
              : t('orders:statusDialog.mobile.updatedBody', {
                  department: label,
                  status: statusLabel,
                }),
          );
        },
        onError: (caught) => setError(errorSummary(caught)),
      },
    );
  };

  return (
    <ModalSheet
      visible={visible}
      title={
        department === 'CUTTING'
          ? t('orders:statusDialog.cuttingTitle')
          : t('orders:statusDialog.operatorTitle')
      }
      description={t('orders:statusDialog.description', {
        number: order.order_number,
        status: enumLabel('production', current),
      })}
      onClose={onClose}
      footer={
        <>
          {error ? (
            <ThemedText type="small" style={styles.error}>
              {error}
            </ThemedText>
          ) : blockedReason ? (
            <ThemedText type="small" style={styles.warning}>
              {blockedReason}
            </ThemedText>
          ) : null}
          <Button
            label={
              mutation.isPending
                ? t('orders:details.saving')
                : t('orders:statusDialog.submit')
            }
            loading={mutation.isPending}
            disabled={mutation.isPending || Boolean(blockedReason)}
            onPress={submit}
          />
        </>
      }
    >
      <ChoiceRow
        label={t('orders:statusDialog.newStatus')}
        options={statuses}
        value={status}
        onChange={setStatus}
      />
      <ThemedText type="small" themeColor="textSecondary">
        {t('orders:statusDialog.creditsHint')}
      </ThemedText>
      <TextArea
        label={t('orders:statusDialog.noteLabel')}
        value={note}
        onChangeText={setNote}
        placeholder={t('orders:statusDialog.notePlaceholder')}
        maxLength={1000}
      />
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  error: {
    color: '#DC2626',
  },
  warning: {
    color: '#B45309',
  },
});

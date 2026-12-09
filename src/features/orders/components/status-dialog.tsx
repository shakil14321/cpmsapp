import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChoiceRow } from '@/components/ui/choice-row';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextArea } from '@/components/ui/text-area';
import { useSession } from '@/features/auth/session';
import type { DepartmentCode, ProductionStatus } from '@/lib/api/types';
import { errorSummary } from '@/lib/api/errors';

import { useUpdateOrderStatus } from '../hooks';
import type { Order } from '../types';

const STATUSES: { value: ProductionStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'COMPLETED', label: 'Completed' },
];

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
      ? 'Cutting is still pending. Operator work can only be completed after cutting is completed.'
      : department === 'CUTTING' &&
          order.operator_status === 'COMPLETED' &&
          status === 'PENDING'
        ? 'The operator already completed this order, so cutting cannot return to pending.'
        : null;

  const label = department === 'CUTTING' ? 'Cutting' : 'Operator';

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
            status === current ? 'Status unchanged' : 'Status updated',
            status === current
              ? 'The request was an accepted no-op; no history row or credit was created.'
              : `${label} status set to ${status.toLowerCase()}.`,
          );
        },
        onError: (caught) => setError(errorSummary(caught)),
      },
    );
  };

  return (
    <ModalSheet
      visible={visible}
      title={`Update ${label.toLowerCase()} status`}
      description={`Order ${order.order_number}. Current status: ${current.toLowerCase()}. The overall status is recalculated by the server.`}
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
            label={mutation.isPending ? 'Saving…' : 'Update status'}
            loading={mutation.isPending}
            disabled={mutation.isPending || Boolean(blockedReason)}
            onPress={submit}
          />
        </>
      }
    >
      <ChoiceRow
        label="New status"
        options={STATUSES}
        value={status}
        onChange={setStatus}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Completing this department credits the employee currently assigned to it,
        once per target period.
      </ThemedText>
      <TextArea
        label="Note (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Add context for the status history…"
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

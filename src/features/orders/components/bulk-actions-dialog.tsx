import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChoiceRow } from '@/components/ui/choice-row';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useAssigneeOptions } from '@/features/employees/hooks';
import { useTheme } from '@/hooks/use-theme';
import { errorSummary } from '@/lib/api/errors';
import type {
  DepartmentCode,
  ProductionStatus,
} from '@/lib/api/types';

import { useBulkAssign, useBulkUpdateStatus } from '../hooks';
import type { OrderListParams, SelectionResolveInput } from '../types';

const DEPARTMENTS: { value: DepartmentCode; label: string }[] = [
  { value: 'CUTTING', label: 'Cutting' },
  { value: 'OPERATOR', label: 'Operator' },
];

const STATUSES: { value: ProductionStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'COMPLETED', label: 'Completed' },
];

type BulkActionsDialogProps = {
  visible: boolean;
  mode: 'status' | 'assign';
  onClose: () => void;
  count: number;
  selection: SelectionResolveInput;
  params: OrderListParams;
  onCompleted: () => void;
};

/**
 * One dialog for both bulk actions.
 *
 * The dialog only collects the change; the selection is resolved and every
 * per-order rule enforced by the backend. The result is reported as explicit
 * updated / unchanged / skipped counts so a partial batch is never shown as a
 * clean success.
 */
export function BulkActionsDialog(props: BulkActionsDialogProps) {
  // Remount on open so department/status/note start clean without an effect.
  return <BulkActionsDialogBody key={props.visible ? 'open' : 'closed'} {...props} />;
}

function BulkActionsDialogBody({
  visible,
  mode,
  onClose,
  count,
  selection,
  params,
  onCompleted,
}: BulkActionsDialogProps) {
  const theme = useTheme();
  const statusMutation = useBulkUpdateStatus(params);
  const assignMutation = useBulkAssign();
  const [department, setDepartment] = useState<DepartmentCode>('CUTTING');
  const [status, setStatus] = useState<ProductionStatus>('COMPLETED');
  const [note, setNote] = useState('');
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const options = useAssigneeOptions(
    department,
    visible && mode === 'assign',
  );

  const pending = statusMutation.isPending || assignMutation.isPending;
  const label = department === 'CUTTING' ? 'cutting' : 'operator';
  const orderWord = count === 1 ? 'order' : 'orders';

  const candidates = (options.data ?? []).filter((employee) =>
    `${employee.full_name} ${employee.employee_code}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const submit = () => {
    setError(null);
    if (mode === 'assign' && !employeeId) {
      setError('Select an employee to assign.');
      return;
    }

    if (mode === 'assign') {
      assignMutation.mutate(
        {
          selection,
          department,
          employee_id: employeeId as string,
        },
        {
          onSuccess: (result) => {
            Alert.alert(
              result.updated > 0 ? 'Bulk assignment finished' : 'No orders reassigned',
              `${result.updated} updated · ${result.unchanged} unchanged · ${result.skipped} skipped`,
            );
            onClose();
            onCompleted();
          },
          onError: (caught) => setError(errorSummary(caught)),
        },
      );
      return;
    }

    statusMutation.mutate(
      {
        selection,
        department,
        status,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          Alert.alert(
            result.updated > 0 ? 'Bulk status update finished' : 'No orders updated',
            `${result.updated} updated · ${result.unchanged} unchanged · ${result.skipped} skipped`,
          );
          onClose();
          onCompleted();
        },
        onError: (caught) => setError(errorSummary(caught)),
      },
    );
  };

  return (
    <ModalSheet
      visible={visible}
      title={
        mode === 'assign'
          ? `Assign ${label} for ${count} ${orderWord}`
          : `Update status for ${count} ${orderWord}`
      }
      description={
        mode === 'assign'
          ? `Replaces the current ${label} assignee on every selected order. Each order keeps its department status and no completion credit moves.`
          : 'Applies one department status to every selected order. Orders you cannot act on are skipped and reported; overall status is recalculated by the server.'
      }
      onClose={onClose}
      footer={
        <>
          {error ? (
            <ThemedText type="small" style={styles.error}>
              {error}
            </ThemedText>
          ) : null}
          <Button
            label={
              pending
                ? 'Saving…'
                : mode === 'assign'
                  ? `Assign ${count} ${orderWord}`
                  : `Update ${count} ${orderWord}`
            }
            loading={pending}
            disabled={pending}
            onPress={submit}
          />
        </>
      }
    >
      <ChoiceRow
        label="Department"
        options={DEPARTMENTS}
        value={department}
        onChange={(next) => {
          setDepartment(next);
          // Eligibility is department-specific; changing it invalidates the
          // current choice.
          setEmployeeId(null);
        }}
      />

      {mode === 'status' ? (
        <>
          <ChoiceRow
            label="New status"
            options={STATUSES}
            value={status}
            onChange={setStatus}
          />
          <TextArea
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="Add context to every status-history entry…"
            maxLength={1000}
          />
        </>
      ) : (
        <>
          <TextField
            label="Search employees"
            value={search}
            onChangeText={setSearch}
            placeholder="Name or employee code…"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {options.isPending ? (
            <ThemedText type="small" themeColor="textSecondary">
              Loading eligible employees…
            </ThemedText>
          ) : options.isError ? (
            <ThemedText type="small" style={styles.error}>
              {errorSummary(options.error)}
            </ThemedText>
          ) : candidates.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No active employee belongs to this department.
            </ThemedText>
          ) : (
            <View style={styles.list}>
              {candidates.map((employee) => {
                const active = employee.id === employeeId;
                return (
                  <Pressable
                    key={employee.id}
                    onPress={() => setEmployeeId(employee.id)}
                    accessibilityRole="button"
                    accessibilityLabel={employee.full_name}
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.option,
                      {
                        backgroundColor: active
                          ? theme.backgroundSelected
                          : theme.backgroundElement,
                      },
                    ]}
                  >
                    <ThemedText type="smallBold">{employee.full_name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {employee.employee_code}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.one,
  },
  option: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    gap: 2,
  },
  error: {
    color: '#DC2626',
  },
});

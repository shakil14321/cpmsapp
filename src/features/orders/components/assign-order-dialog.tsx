import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useAssigneeOptions } from '@/features/employees/hooks';
import type { DepartmentCode, UserRef } from '@/lib/api/types';
import { errorSummary } from '@/lib/api/errors';
import { useTheme } from '@/hooks/use-theme';

import { useAssignOrder } from '../hooks';

type AssignOrderDialogProps = {
  visible: boolean;
  onClose: () => void;
  orderId: string;
  orderNumber: string;
  department: DepartmentCode;
  current: UserRef | null;
};

/**
 * Assign or reassign one department of an order.
 *
 * Only active members of the department are offered; the backend validates the
 * membership again and appends immutable assignment history. Reassignment keeps
 * the department status and never moves completion credit.
 */
export function AssignOrderDialog(props: AssignOrderDialogProps) {
  // Remount on open so the form always starts clean without a setState effect.
  return (
    <AssignOrderDialogBody key={props.visible ? 'open' : 'closed'} {...props} />
  );
}

function AssignOrderDialogBody({
  visible,
  onClose,
  orderId,
  orderNumber,
  department,
  current,
}: AssignOrderDialogProps) {
  const theme = useTheme();
  const mutation = useAssignOrder(orderId);
  const options = useAssigneeOptions(department, visible);
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const candidates = (options.data ?? []).filter(
    (employee) =>
      employee.id !== current?.id &&
      `${employee.full_name} ${employee.employee_code}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );

  const label = department === 'CUTTING' ? 'Cutting Man' : 'Operator';
  const submit = () => {
    if (!employeeId) {
      setError('Select an employee to assign.');
      return;
    }
    setError(null);
    mutation.mutate(
      { department, employee_id: employeeId },
      {
        onSuccess: () => {
          onClose();
          Alert.alert('Assignment updated', `${label} assigned on ${orderNumber}.`);
        },
        onError: (caught) => setError(errorSummary(caught)),
      },
    );
  };

  return (
    <ModalSheet
      visible={visible}
      title={`Assign ${label}`}
      description={`Order ${orderNumber}. Currently ${
        current ? `${current.full_name} (${current.employee_code})` : 'unassigned'
      }. Reassignment keeps the department status and does not transfer credit.`}
      onClose={onClose}
      footer={
        <>
          {error ? (
            <ThemedText type="small" style={styles.error}>
              {error}
            </ThemedText>
          ) : null}
          <Button
            label={mutation.isPending ? 'Saving…' : 'Save assignment'}
            loading={mutation.isPending}
            disabled={mutation.isPending || options.isPending || options.isError}
            onPress={submit}
          />
        </>
      }
    >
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
          No other active employee belongs to this department.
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

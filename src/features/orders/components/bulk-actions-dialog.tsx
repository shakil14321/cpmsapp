import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { ChoiceRow } from '@/components/ui/choice-row';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useAssigneeOptions } from '@/features/employees/hooks';
import { enumLabel } from '@/i18n/labels';
import { useTheme } from '@/hooks/use-theme';
import { errorSummary } from '@/lib/api/errors';
import type {
  DepartmentCode,
  ProductionStatus,
} from '@/lib/api/types';
import { formatNumber } from '@/lib/utils/format';

import { useBulkAssign, useBulkUpdateStatus } from '../hooks';
import type { OrderListParams, SelectionResolveInput } from '../types';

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
  const { t } = useTranslation();
  const departments: { value: DepartmentCode; label: string }[] = [
    { value: 'CUTTING', label: enumLabel('department', 'CUTTING') },
    { value: 'OPERATOR', label: enumLabel('department', 'OPERATOR') },
  ];
  const statuses: { value: ProductionStatus; label: string }[] = [
    { value: 'PENDING', label: enumLabel('production', 'PENDING') },
    { value: 'COMPLETED', label: enumLabel('production', 'COMPLETED') },
  ];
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
  const label = enumLabel('department', department);

  const candidates = (options.data ?? []).filter((employee) =>
    `${employee.full_name} ${employee.employee_code}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  const submit = () => {
    setError(null);
    if (mode === 'assign' && !employeeId) {
      setError(t('orders:bulkAssign.selectEmployeeError'));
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
              result.updated > 0
                ? t('orders:bulkAssign.finished')
                : t('orders:bulkAssign.noneReassigned'),
              t('orders:bulkAssign.summary', {
                updated: formatNumber(result.updated),
                unchanged: formatNumber(result.unchanged),
                skipped: formatNumber(result.skipped),
              }),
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
            result.updated > 0
              ? t('orders:bulkStatus.finished')
              : t('orders:bulkStatus.noneUpdated'),
            t('orders:bulkStatus.summary', {
              updated: formatNumber(result.updated),
              unchanged: formatNumber(result.unchanged),
              skipped: formatNumber(result.skipped),
            }),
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
          ? t('orders:bulkAssign.title', {
              department: label,
              count,
              formatted: formatNumber(count),
            })
          : t('orders:bulkStatus.title', {
              count,
              formatted: formatNumber(count),
            })
      }
      description={
        mode === 'assign'
          ? t('orders:bulkAssign.description', { department: label })
          : t('orders:bulkStatus.description')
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
                ? t('orders:bulkAssign.saving')
                : mode === 'assign'
                  ? t('orders:bulkAssign.submit', {
                      count,
                      formatted: formatNumber(count),
                    })
                  : t('orders:bulkStatus.submit', {
                      count,
                      formatted: formatNumber(count),
                    })
            }
            loading={pending}
            disabled={pending}
            onPress={submit}
          />
        </>
      }
    >
      <ChoiceRow
        label={t('orders:bulkAssign.department')}
        options={departments}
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
            label={t('orders:bulkStatus.newStatus')}
            options={statuses}
            value={status}
            onChange={setStatus}
          />
          <TextArea
            label={t('orders:bulkStatus.noteLabel')}
            value={note}
            onChangeText={setNote}
            placeholder={t('orders:bulkStatus.notePlaceholder')}
            maxLength={1000}
          />
        </>
      ) : (
        <>
          <TextField
            label={t('orders:assignDialog.mobile.searchLabel')}
            value={search}
            onChangeText={setSearch}
            placeholder={t('orders:assignDialog.mobile.searchPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {options.isPending ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('orders:bulkAssign.loadingEmployees')}
            </ThemedText>
          ) : options.isError ? (
            <ThemedText type="small" style={styles.error}>
              {errorSummary(options.error)}
            </ThemedText>
          ) : candidates.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('orders:bulkAssign.noActive')}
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

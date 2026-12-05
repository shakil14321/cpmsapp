import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { describeApiError } from '@/components/feedback/api-error-state';
import { FormError } from '@/components/feedback/form-error';
import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { OptionSheet } from '@/components/ui/option-sheet';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useAssigneeOptions } from '@/features/employees/hooks';
import {
  useCreateTarget,
  useTarget,
  useUpdateTarget,
} from '@/features/targets/hooks';
import type { EmployeeTarget, TargetInput } from '@/features/targets/types';
import { isIsoDate, periodRange } from '@/features/targets/utils';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api/errors';
import {
  DEPARTMENTS,
  PERIOD_TYPES,
  type DepartmentCode,
  type PeriodType,
} from '@/lib/api/types';
import { applyApiError } from '@/lib/utils/form-errors';
import { humanize } from '@/lib/utils/format';

const FIELDS = [
  'employee',
  'department',
  'period_type',
  'start_date',
  'end_date',
  'target_count',
];

function ChoiceChip({
  label,
  active,
  disabled = false,
  onPress,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      style={[
        styles.chip,
        {
          backgroundColor: active
            ? theme.backgroundSelected
            : theme.backgroundElement,
        },
        disabled ? styles.disabled : null,
      ]}
    >
      <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function FieldHint({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <ThemedText type="small" style={styles.error}>
      {message}
    </ThemedText>
  );
}

/**
 * Create or edit one target.
 *
 * `target` present means edit: the form is mounted only once the record is
 * loaded, so the initial values come from the props instead of an effect.
 * Fields the backend freezes once completion credits exist (employee,
 * department, period type, date range) are disabled, and a frozen target is
 * submitted as `{ target_count }` alone.
 */
function TargetForm({ target }: { target?: EmployeeTarget }) {
  const { can } = useSession();
  const theme = useTheme();

  const frozen = target !== undefined && target.achieved_count > 0;

  const [department, setDepartment] = useState<DepartmentCode | null>(
    target?.department ?? null,
  );
  const [employeeId, setEmployeeId] = useState<string | null>(
    target?.employee.id ?? null,
  );
  const [periodType, setPeriodType] = useState<PeriodType | null>(
    target?.period_type ?? null,
  );
  const [startDate, setStartDate] = useState(target?.start_date ?? '');
  const [endDate, setEndDate] = useState(target?.end_date ?? '');
  const [targetCount, setTargetCount] = useState(
    target ? String(target.target_count) : '',
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const createTarget = useCreateTarget();
  const updateTarget = useUpdateTarget(target?.id ?? '');

  const canViewEmployees = can('employees.view_employee');
  const employees = useAssigneeOptions(
    department ?? 'CUTTING',
    canViewEmployees && department !== null,
  );

  const employeeOptions = employees.data ?? [];
  const selectedEmployee =
    employeeOptions.find((employee) => employee.id === employeeId) ??
    (target && target.employee.id === employeeId ? target.employee : null);
  const busy = createTarget.isPending || updateTarget.isPending;

  const chooseDepartment = (next: DepartmentCode) => {
    setDepartment(next);
    // Membership is department-specific: the employee chosen for the previous
    // department may not be a valid member of this one.
    if (next !== department) setEmployeeId(null);
  };

  const choosePeriod = (next: PeriodType) => {
    setPeriodType(next);
    if (frozen) return;
    const range = periodRange(next);
    setStartDate(range.start);
    setEndDate(range.end);
  };

  const submit = () => {
    const errors: Record<string, string> = {};
    const count = Number(targetCount);

    if (!department) errors.department = 'Choose the department.';
    if (!employeeId) errors.employee = 'Choose the employee.';
    if (!periodType) errors.period_type = 'Choose a period type.';
    if (!isIsoDate(startDate)) errors.start_date = 'Use YYYY-MM-DD.';
    if (!isIsoDate(endDate)) errors.end_date = 'Use YYYY-MM-DD.';
    if (
      isIsoDate(startDate) &&
      isIsoDate(endDate) &&
      endDate < startDate
    ) {
      errors.end_date = 'End date must be on or after start date.';
    }
    if (!Number.isInteger(count) || count < 1) {
      errors.target_count = 'Enter a whole number of at least 1.';
    }

    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;
    if (!department || !employeeId || !periodType) return;

    const onError = (error: unknown) => {
      applyApiError(error, {
        fields: FIELDS,
        setError: (field, message) =>
          setFieldErrors((current) => ({ ...current, [field]: message })),
        setServerError: setFormError,
      });
    };

    if (target) {
      const input: Partial<TargetInput> = frozen
        ? { target_count: count }
        : {
            employee: employeeId,
            department,
            period_type: periodType,
            start_date: startDate,
            end_date: endDate,
            target_count: count,
          };
      updateTarget.mutate(input, {
        onSuccess: () => router.back(),
        onError,
      });
      return;
    }

    createTarget.mutate(
      {
        employee: employeeId,
        department,
        period_type: periodType,
        start_date: startDate,
        end_date: endDate,
        target_count: count,
      },
      {
        onSuccess: (created) =>
          router.replace(`/targets/${created.id}` as Href),
        onError,
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {formError ? <FormError message={formError} /> : null}

      <Card style={styles.card}>
        <ThemedText type="smallBold">Assignment</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          An overlapping target for the same employee and period type is
          rejected, and so is an employee without an active membership in the
          chosen department.
        </ThemedText>

        <ThemedText type="small" themeColor="textSecondary">
          Department
        </ThemedText>
        <View style={styles.chips}>
          {DEPARTMENTS.map((option) => (
            <ChoiceChip
              key={option.value}
              label={option.label}
              active={department === option.value}
              disabled={frozen}
              onPress={() => chooseDepartment(option.value)}
            />
          ))}
        </View>
        <FieldHint message={fieldErrors.department} />

        {canViewEmployees ? (
          <>
            <Pressable
              onPress={() => setPickerOpen(true)}
              disabled={frozen || department === null}
              accessibilityRole="button"
              accessibilityLabel={
                selectedEmployee
                  ? `Employee ${selectedEmployee.full_name}. Change employee`
                  : 'Choose employee'
              }
              style={[
                styles.picker,
                {
                  borderColor: fieldErrors.employee
                    ? '#DC2626'
                    : theme.backgroundSelected,
                  backgroundColor: theme.backgroundElement,
                },
                frozen || department === null ? styles.disabled : null,
              ]}
            >
              <ThemedText type="small" themeColor="textSecondary">
                Employee
              </ThemedText>
              <ThemedText type="smallBold">
                {selectedEmployee
                  ? `${selectedEmployee.full_name} · ${selectedEmployee.employee_code}`
                  : department === null
                    ? 'Choose a department first'
                    : 'Choose employee'}
              </ThemedText>
            </Pressable>
            <FieldHint message={fieldErrors.employee} />
          </>
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Choosing an employee requires employees.view_employee, which your
            account does not hold — a target cannot be created without one.
          </ThemedText>
        )}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Target</ThemedText>

        <ThemedText type="small" themeColor="textSecondary">
          Period type
        </ThemedText>
        <View style={styles.chips}>
          {PERIOD_TYPES.map((option) => (
            <ChoiceChip
              key={option.value}
              label={option.label}
              active={periodType === option.value}
              disabled={frozen}
              onPress={() => choosePeriod(option.value)}
            />
          ))}
        </View>
        <FieldHint message={fieldErrors.period_type} />

        <View style={styles.dates}>
          <View style={styles.dateField}>
            <TextField
              label="Start date"
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!frozen}
              error={fieldErrors.start_date}
            />
          </View>
          <View style={styles.dateField}>
            <TextField
              label="End date"
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!frozen}
              error={fieldErrors.end_date}
            />
          </View>
        </View>

        <TextField
          label="Target count"
          value={targetCount}
          onChangeText={setTargetCount}
          placeholder="e.g. 40"
          keyboardType="number-pad"
          error={fieldErrors.target_count}
        />
      </Card>

      {frozen ? (
        <ThemedText type="small" themeColor="textSecondary">
          This target already holds completion credits, so only the target count
          can change. Changing the employee, department, period type or dates
          would misattribute those credits, and the backend refuses it.
        </ThemedText>
      ) : null}

      <Button
        label={target ? 'Save changes' : 'Create target'}
        onPress={submit}
        loading={busy}
        disabled={!canViewEmployees}
      />

      <OptionSheet
        key={pickerOpen ? 'open' : 'closed'}
        visible={pickerOpen}
        title="Employee"
        description={
          department
            ? `Active ${humanize(department)} members`
            : undefined
        }
        options={employeeOptions.map((employee) => ({
          value: employee.id,
          label: employee.full_name,
          description: employee.employee_code,
        }))}
        onSelect={(value) => {
          setEmployeeId(value);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
        isLoading={employees.isPending}
        errorText={employees.isError ? errorMessage(employees.error) : null}
        emptyLabel="No active employees in this department."
        searchable
      />
    </ScrollView>
  );
}

function TargetFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const query = useTarget(id);

  if (!id) return <TargetForm />;

  if (query.isPending) return <LoadingView label="Loading target…" />;

  if (query.isError) {
    const { title, description } = describeApiError(query.error);
    return (
      <StateView title={title} description={description}>
        <Button
          label="Back to targets"
          variant="secondary"
          onPress={() => router.replace('/targets' as Href)}
          style={styles.action}
        />
      </StateView>
    );
  }

  return <TargetForm target={query.data} />;
}

/**
 * Create (`/targets/form`) or edit (`/targets/form?id=…`) one target.
 *
 * Both paths need `targets.manage_targets`; editing additionally reads the
 * record, which the backend gates on `targets.view_targets`.
 */
export default function TargetFormRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  return (
    <>
      <Stack.Screen
        options={{ title: id ? 'Edit target' : 'New target' }}
      />
      <RequirePermission permissions={['targets.manage_targets']}>
        <TargetFormScreen />
      </RequirePermission>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  card: {
    gap: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
  },
  picker: {
    gap: Spacing.half,
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  dates: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  dateField: {
    flex: 1,
  },
  disabled: {
    opacity: 0.5,
  },
  error: {
    color: '#DC2626',
  },
  action: {
    marginTop: Spacing.two,
    minWidth: 180,
  },
});

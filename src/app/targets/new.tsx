import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { OptionSheet } from '@/components/ui/option-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import type { Employee } from '@/features/employees/types';
import {
  useAddDepartmentMember,
  useDepartments,
} from '@/features/rbac/hooks';
import {
  useCreateTargetConfiguration,
  useTargetEmployees,
} from '@/features/targets/hooks';
import { useTheme } from '@/hooks/use-theme';
import { errorSummary } from '@/lib/api/errors';
import { DEPARTMENTS, type DepartmentCode } from '@/lib/api/types';
import { humanize } from '@/lib/utils/format';

function DepartmentChip({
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
      accessibilityLabel={`Department ${label}`}
      style={[
        styles.chip,
        {
          backgroundColor: active
            ? theme.backgroundSelected
            : theme.backgroundElement,
        },
      ]}
    >
      <ThemedText type="small" themeColor={active ? 'text' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * Add an employee to the chosen department from inside the form.
 *
 * A target can only exist for a department the employee belongs to, so a new
 * employee with no membership is blocked until one is added. This does that in
 * one tap instead of sending the user to the departments screen.
 */
function AddToDepartment({
  employee,
  department,
  label,
}: {
  employee: Employee;
  department: DepartmentCode;
  label: string;
}) {
  const queryClient = useQueryClient();
  const departments = useDepartments({ page_size: 200, is_active: true });
  const target =
    departments.data?.results.find((item) => item.code === department) ?? null;
  const add = useAddDepartmentMember(target?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  return (
    <View style={styles.field}>
      <Button
        label={add.isPending ? 'Adding…' : `Add to ${label}`}
        variant="secondary"
        loading={add.isPending}
        disabled={!target || add.isPending}
        onPress={() => {
          if (!target) return;
          setError(null);
          add.mutate(
            {
              userId: employee.id,
              isPrimary: employee.departments.length === 0,
            },
            {
              onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: ['employees'] });
              },
              onError: (mutationError) =>
                setError(errorSummary(mutationError)),
            },
          );
        }}
      />
      {departments.isError ? (
        <ThemedText type="small" style={styles.error}>
          {errorSummary(departments.error)}
        </ThemedText>
      ) : null}
      {error ? (
        <ThemedText type="small" style={styles.error}>
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

/**
 * Create a recurring target configuration.
 *
 * A target period is never created by hand: a configuration generates one daily
 * period from today and one weekly period for the rest of the current week. The
 * backend owns those dates, so this form only collects the employee, department
 * and targets.
 */
function NewTargetForm() {
  const theme = useTheme();
  const { can } = useSession();
  const create = useCreateTargetConfiguration();
  const canViewEmployees = can('employees.view_employee');
  const employees = useTargetEmployees(canViewEmployees);

  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [department, setDepartment] = useState<DepartmentCode | null>(null);
  const [dailyTarget, setDailyTarget] = useState('10');
  const [weeklyTarget, setWeeklyTarget] = useState('50');
  const [notes, setNotes] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Every active employee is listed, including those with no department yet: a
  // hidden employee looks like a broken form. Membership is checked below and
  // can be added in one tap when the account is allowed to manage members.
  const candidates = employees.data ?? [];
  const departmentLabel =
    DEPARTMENTS.find((option) => option.value === department)?.label ??
    'this department';
  const canManageMembers = can('departments.manage_members');

  const selectedEmployee =
    candidates.find((employee) => employee.id === employeeId) ?? null;
  const isMember =
    selectedEmployee !== null &&
    department !== null &&
    selectedEmployee.departments.includes(department);

  const options = candidates.map((employee) => ({
    value: employee.id,
    label: employee.full_name,
    description: `${employee.employee_code} · ${
      employee.departments.map(humanize).join(', ') || 'No department'
    }`,
  }));

  const validate = () => {
    const next: Record<string, string> = {};
    if (!department) next.department = 'Select a department.';
    if (!employeeId) {
      next.employee = 'Select an employee.';
    } else if (!isMember) {
      next.employee = `${selectedEmployee?.full_name ?? 'This employee'} is not in the ${departmentLabel} department. Add the employee to it first.`;
    }

    const daily = Number(dailyTarget);
    if (!Number.isInteger(daily) || daily < 1) {
      next.daily_target = 'Enter a whole number of at least 1.';
    }

    const weekly = Number(weeklyTarget);
    if (!Number.isInteger(weekly) || weekly < 1) {
      next.weekly_target = 'Enter a whole number of at least 1.';
    }

    if (notes.trim().length > 500) next.notes = 'At most 500 characters.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = () => {
    setFormError(null);
    if (!validate() || !department || !employeeId) return;

    create.mutate(
      {
        employee: employeeId,
        department,
        daily_target: Number(dailyTarget),
        weekly_target: Number(weeklyTarget),
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          Alert.alert(
            'Target configured',
            'The daily target starts the next day and the weekly target starts the next Monday, as a full Monday–Sunday week. Nothing starts on the creation day.',
            [
              {
                text: 'OK',
                onPress: () =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace('/targets' as Href),
              },
            ],
          );
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: 'New target' }} />

      <Card style={styles.card}>
        <ThemedText type="smallBold">How targets are created</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          A target configuration repeats automatically. The daily target starts
          the next day and the weekly target starts the next Monday, as a full
          Monday–Sunday week. Nothing applies to the creation day or to a day
          that has already passed.
        </ThemedText>
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Employee and department</ThemedText>

        <View style={styles.field}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Department
          </ThemedText>
          <View style={styles.chipRow}>
            {DEPARTMENTS.map((option) => (
              <DepartmentChip
                key={option.value}
                label={option.label}
                active={department === option.value}
                onPress={() => {
                  setDepartment(option.value);
                  setEmployeeId(null);
                }}
              />
            ))}
          </View>
          {errors.department ? (
            <ThemedText type="small" style={styles.error}>
              {errors.department}
            </ThemedText>
          ) : null}
        </View>

        <View style={styles.field}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            Employee
          </ThemedText>
          <Pressable
            onPress={() => setPickerOpen(true)}
            disabled={!canViewEmployees || department === null}
            accessibilityRole="button"
            accessibilityLabel="Select employee"
                          style={[
              styles.select,
              {
                backgroundColor: theme.backgroundElement,
                borderColor: theme.backgroundSelected,
              },
            ]}
          >
            <ThemedText
              type="small"
              themeColor={selectedEmployee ? 'text' : 'textSecondary'}
              numberOfLines={1}
            >
              {selectedEmployee
                ? `${selectedEmployee.full_name} · ${selectedEmployee.employee_code}`
                : department === null
                  ? 'Choose a department first'
                  : 'Select an employee'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              ▾
            </ThemedText>
          </Pressable>
          {!canViewEmployees ? (
            <ThemedText type="small" style={styles.warning}>
              Your account cannot list employees, so no employee can be chosen
              here. Ask an administrator to grant employees.view_employee.
            </ThemedText>
          ) : employees.isError ? (
            <ThemedText type="small" style={styles.error}>
              {errorSummary(employees.error)}
            </ThemedText>
          ) : null}
          {selectedEmployee && department !== null && !isMember ? (
            <ThemedText type="small" style={styles.warning}>
              {selectedEmployee.full_name} is not a member of the{' '}
              {departmentLabel} department. A target needs a department
              membership.
            </ThemedText>
          ) : null}
          {selectedEmployee && department !== null && !isMember && canManageMembers ? (
            <AddToDepartment
              employee={selectedEmployee}
              department={department}
              label={departmentLabel}
            />
          ) : null}
          {errors.employee ? (
            <ThemedText type="small" style={styles.error}>
              {errors.employee}
            </ThemedText>
          ) : null}
        </View>
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Targets</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Daily and weekly targets are configured independently; the weekly
          target is never derived from the daily one.
        </ThemedText>

        <TextField
          label="Daily target *"
          value={dailyTarget}
          onChangeText={setDailyTarget}
          error={errors.daily_target}
          hint="Completed orders expected on every calendar day."
          keyboardType="number-pad"
        />
        <TextField
          label="Weekly target *"
          value={weeklyTarget}
          onChangeText={setWeeklyTarget}
          error={errors.weekly_target}
          hint="Full Monday–Sunday target. Holidays never reduce it."
          keyboardType="number-pad"
        />
        <TextArea
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          error={errors.notes}
          placeholder="Optional note for administrators"
          maxLength={500}
        />
      </Card>

      {formError ? (
        <View style={styles.alert}>
          <ThemedText type="small" style={styles.alertText}>
            {formError}
          </ThemedText>
        </View>
      ) : null}

      <Button
        label={create.isPending ? 'Creating…' : 'Create target'}
        loading={create.isPending}
        disabled={create.isPending || !canViewEmployees}
        onPress={submit}
      />

      <OptionSheet
        visible={pickerOpen}
        title="Employee"
        description={
          department === null
            ? 'Select a department first.'
            : `All active employees are listed. The target is set for the ${departmentLabel} department.`
        }
        options={options}
        onSelect={(value) => {
          setEmployeeId(value);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
        isLoading={employees.isPending}
        errorText={
          employees.isError ? 'The employee list could not be loaded.' : null
        }
        emptyLabel="No active employee exists."
        searchable
      />
    </ScrollView>
  );
}

export default function NewTargetScreen() {
  return (
    <RequirePermission permissions={['targets.manage_targets']}>
      <NewTargetForm />
    </RequirePermission>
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
  field: {
    gap: Spacing.one,
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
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
  error: {
    color: '#DC2626',
  },
  warning: {
    color: '#B45309',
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
});

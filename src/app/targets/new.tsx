import { useQueryClient } from '@tanstack/react-query';
import { router, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { enumLabel } from '@/i18n/labels';
import { useTheme } from '@/hooks/use-theme';
import { errorSummary } from '@/lib/api/errors';
import type { DepartmentCode } from '@/lib/api/types';

function DepartmentChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={t('targets:mobileForm.departmentChipA11y', {
        department: label,
      })}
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
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const departments = useDepartments({ page_size: 200, is_active: true });
  const target =
    departments.data?.results.find((item) => item.code === department) ?? null;
  const add = useAddDepartmentMember(target?.id ?? '');
  const [error, setError] = useState<string | null>(null);

  return (
    <View style={styles.field}>
      <Button
        label={
          add.isPending
            ? t('targets:mobileForm.adding')
            : t('targets:mobileForm.addTo', { department: label })
        }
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
  const { t } = useTranslation();
  const theme = useTheme();
  const { can } = useSession();
  const departments: DepartmentCode[] = ['CUTTING', 'OPERATOR'];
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
  const departmentLabel = department
    ? enumLabel('department', department)
    : t('targets:mobileForm.thisDepartment');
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
      employee.departments
        .map((item) => enumLabel('department', item))
        .join(', ') || t('targets:mobileForm.noDepartment')
    }`,
  }));

  const validate = () => {
    const next: Record<string, string> = {};
    if (!department)
      next.department = t('validation:selectDepartment');
    if (!employeeId) {
      next.employee = t('validation:selectEmployee');
    } else if (!isMember) {
      next.employee = t('targets:mobileForm.notMemberShort', {
        name: selectedEmployee?.full_name ?? t('targets:mobileForm.thisEmployee'),
        department: departmentLabel,
      });
    }

    const daily = Number(dailyTarget);
    if (!Number.isInteger(daily) || daily < 1) {
      next.daily_target = t('validation:atLeast1');
    }

    const weekly = Number(weeklyTarget);
    if (!Number.isInteger(weekly) || weekly < 1) {
      next.weekly_target = t('validation:atLeast1');
    }

    if (notes.trim().length > 500) next.notes = t('validation:max500');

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
            t('targets:mobileForm.configuredTitle'),
            t('targets:mobileForm.configuredBody'),
            [
              {
                text: t('common:actions.ok'),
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
      <Stack.Screen
        options={{ title: t('navigation:screenTitles.newTarget') }}
      />

      <Card style={styles.card}>
        <ThemedText type="smallBold">
          {t('targets:mobileForm.howCreatedTitle')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('targets:mobileForm.howCreatedBody')}
        </ThemedText>
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">
          {t('targets:mobileForm.employeeDeptTitle')}
        </ThemedText>

        <View style={styles.field}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t('common:labels.department')}
          </ThemedText>
          <View style={styles.chipRow}>
            {departments.map((option) => (
              <DepartmentChip
                key={option}
                label={enumLabel('department', option)}
                active={department === option}
                onPress={() => {
                  setDepartment(option);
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
            {t('targets:configForm.employee')}
          </ThemedText>
          <Pressable
            onPress={() => setPickerOpen(true)}
            disabled={!canViewEmployees || department === null}
            accessibilityRole="button"
            accessibilityLabel={t('targets:mobileForm.selectEmployeeA11y')}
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
                  ? t('targets:mobileForm.chooseDepartmentFirst')
                  : t('targets:configForm.selectEmployee')}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              ▾
            </ThemedText>
          </Pressable>
          {!canViewEmployees ? (
            <ThemedText type="small" style={styles.warning}>
              {t('targets:mobileForm.noEmployeeList')}
            </ThemedText>
          ) : employees.isError ? (
            <ThemedText type="small" style={styles.error}>
              {errorSummary(employees.error)}
            </ThemedText>
          ) : null}
          {selectedEmployee && department !== null && !isMember ? (
            <ThemedText type="small" style={styles.warning}>
              {t('targets:mobileForm.notMemberLong', {
                name: selectedEmployee.full_name,
                department: departmentLabel,
              })}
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
        <ThemedText type="smallBold">
          {t('targets:mobileForm.targetsTitle')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('targets:mobileForm.targetsHint')}
        </ThemedText>

        <TextField
          label={t('targets:mobileForm.dailyTargetLabel')}
          value={dailyTarget}
          onChangeText={setDailyTarget}
          error={errors.daily_target}
          hint={t('targets:configForm.dailyHint')}
          keyboardType="number-pad"
        />
        <TextField
          label={t('targets:mobileForm.weeklyTargetLabel')}
          value={weeklyTarget}
          onChangeText={setWeeklyTarget}
          error={errors.weekly_target}
          hint={t('targets:configForm.weeklyHint')}
          keyboardType="number-pad"
        />
        <TextArea
          label={t('targets:configForm.notes')}
          value={notes}
          onChangeText={setNotes}
          error={errors.notes}
          placeholder={t('targets:configForm.notesPlaceholder')}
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
        label={
          create.isPending
            ? t('orders:createPage.mobile.creating')
            : t('targets:mobileForm.createTarget')
        }
        loading={create.isPending}
        disabled={create.isPending || !canViewEmployees}
        onPress={submit}
      />

      <OptionSheet
        visible={pickerOpen}
        title={t('targets:configForm.employee')}
        description={
          department === null
            ? t('targets:mobileForm.pickerDeptFirst')
            : t('targets:mobileForm.pickerDescription', {
                department: departmentLabel,
              })
        }
        options={options}
        onSelect={(value) => {
          setEmployeeId(value);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
        isLoading={employees.isPending}
        errorText={
          employees.isError ? t('targets:mobileForm.loadEmployeesError') : null
        }
        emptyLabel={t('targets:mobileForm.emptyEmployees')}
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

import { router, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ActiveBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import {
  useEmployee,
  useSetEmployeeActive,
  useUpdateEmployee,
} from '@/features/employees/hooks';
import type { Employee } from '@/features/employees/types';
import { useAssignableRoles } from '@/features/rbac/hooks';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import { formatDate, humanize } from '@/lib/utils/format';

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" numberOfLines={1} style={styles.metaValue}>
        {value}
      </ThemedText>
    </View>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EmployeeDetail({ employee }: { employee: Employee }) {
  const { can, user } = useSession();
  const mutation = useSetEmployeeActive(employee.id);
  const canEdit = can('employees.edit_employee');
  const canAssignRoles = can('users.manage_users');
  const canReadRoles = can('roles.view_roles');
  const rolesQuery = useAssignableRoles(canAssignRoles && canReadRoles);

  const [editOpen, setEditOpen] = useState(false);

  const canChangeStatus = can('employees.deactivate_employee');
  // Same pair of permissions the access workspace's own route guard accepts.
  const canManageAccess =
    can('users.manage_users') || can('scopes.manage_user_restrictions');
  // The backend refuses self-deactivation (PolicyConflict), so never offer it.
  const isSelf = user?.id === employee.id;

  const changeStatus = () => {
    const nextActive = !employee.is_active;

    Alert.alert(
      nextActive ? 'Reactivate this employee?' : 'Deactivate this employee?',
      nextActive
        ? 'They will be able to sign in again. Roles revoked by the deactivation are not restored — assign them again explicitly.'
        : 'They will no longer be able to sign in and their active roles are revoked. Production history is preserved, and their current order assignments must be reassigned.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: nextActive ? 'Reactivate' : 'Deactivate',
          style: nextActive ? 'default' : 'destructive',
          onPress: () =>
            mutation.mutate(nextActive, {
              onSuccess: (updated) => {
                // Present only when the account still holds order assignments.
                const detail =
                  'detail' in updated && typeof updated.detail === 'string'
                    ? updated.detail
                    : undefined;
                if (detail) Alert.alert('Employee deactivated', detail);
              },
              onError: (error) =>
                Alert.alert('Could not change status', errorMessage(error)),
            }),
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: employee.full_name }} />

      <View style={styles.badges}>
        <ActiveBadge active={employee.is_active} />
        {employee.departments.map((department) => (
          <View key={department} style={styles.chip}>
            <ThemedText type="small" themeColor="textSecondary">
              {humanize(department)}
            </ThemedText>
          </View>
        ))}
        <View style={styles.chip}>
          <ThemedText type="small" themeColor="textSecondary">
            {employee.email_verified_at ? 'Email verified' : 'Email unverified'}
          </ThemedText>
        </View>
      </View>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Account</ThemedText>
        <MetaRow label="Full name" value={employee.full_name} />
        <MetaRow label="Employee code" value={employee.employee_code} />
        <MetaRow label="Username" value={employee.username} />
        <MetaRow label="Email" value={employee.email || '—'} />
        <MetaRow
          label="Email verified"
          value={
            employee.email_verified_at
              ? formatDate(employee.email_verified_at)
              : 'Not verified'
          }
        />
        <MetaRow label="Joined" value={formatDate(employee.date_joined)} />
        {canEdit ? (
          <Button
            label="Edit employee"
            variant="secondary"
            onPress={() => setEditOpen(true)}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Access</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Dynamic RBAC roles drive authorization; active department memberships
          drive order assignment eligibility.
        </ThemedText>

        <View style={styles.section}>
          <ThemedText type="small" themeColor="textSecondary">
            Active RBAC roles
          </ThemedText>
          {employee.roles.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No roles — this account can sign in but cannot do anything.
            </ThemedText>
          ) : (
            <View style={styles.roleChips}>
              {employee.roles.map((role) => (
                <View key={role} style={styles.roleChip}>
                  <ThemedText type="small" style={styles.roleChipText}>
                    {humanize(role)}
                  </ThemedText>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <ThemedText type="small" themeColor="textSecondary">
            Departments
          </ThemedText>
          <ThemedText type="smallBold">
            {employee.departments.length > 0
              ? employee.departments.map(humanize).join(', ')
              : 'No active department membership'}
          </ThemedText>
        </View>

        {canManageAccess ? (
          <Button
            label="Manage roles & access"
            variant="secondary"
            onPress={() => router.push(`/admin/users/${employee.id}` as Href)}
          />
        ) : null}
      </Card>

      {canChangeStatus ? (
        <View style={styles.actions}>
          <Button
            label={
              mutation.isPending
                ? 'Saving…'
                : employee.is_active
                  ? 'Deactivate employee'
                  : 'Reactivate employee'
            }
            variant={employee.is_active ? 'danger' : 'primary'}
            loading={mutation.isPending}
            disabled={mutation.isPending || isSelf}
            onPress={changeStatus}
          />
          <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
            {isSelf
              ? 'You cannot deactivate your own account.'
              : 'Reactivation never restores previously held roles.'}
          </ThemedText>
        </View>
      ) : null}

      <EmployeeEditSheet
        key={editOpen ? 'open' : 'closed'}
        visible={editOpen}
        employee={employee}
        canAssignRoles={canAssignRoles}
        canReadRoles={canReadRoles}
        roles={rolesQuery.data ?? []}
        rolesPending={rolesQuery.isPending}
        rolesError={rolesQuery.error}
        onClose={() => setEditOpen(false)}
      />
    </ScrollView>
  );
}

type RoleOption = { id: string; code: string; name: string };

/** Map the employee's role codes onto catalogue ids without inventing any. */
function seedRoleIds(employee: Employee, roles: RoleOption[]): string[] {
  const byCode = new Map(roles.map((role) => [role.code, role.id]));
  return employee.roles
    .map((code) => byCode.get(code))
    .filter((id): id is string => Boolean(id));
}

/**
 * Edit sheet for one employee.
 *
 * Mounted (and therefore state-initialised) when the sheet opens, so the draft
 * always starts from the current record. Role ids are derived from the
 * catalogue as it arrives until the user makes a selection.
 */
function EmployeeEditSheet({
  visible,
  employee,
  canAssignRoles,
  canReadRoles,
  roles,
  rolesPending,
  rolesError,
  onClose,
}: {
  visible: boolean;
  employee: Employee;
  canAssignRoles: boolean;
  canReadRoles: boolean;
  roles: RoleOption[];
  rolesPending: boolean;
  rolesError: unknown;
  onClose: () => void;
}) {
  const theme = useTheme();
  const update = useUpdateEmployee(employee.id);
  const [fullName, setFullName] = useState(employee.full_name);
  const [employeeCode, setEmployeeCode] = useState(employee.employee_code);
  const [email, setEmail] = useState(employee.email ?? '');
  const [roleSelection, setRoleSelection] = useState<string[] | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const roleIds = roleSelection ?? seedRoleIds(employee, roles);

  const toggleRole = (id: string) => {
    setRoleSelection((current) => {
      const base = current ?? seedRoleIds(employee, roles);
      return base.includes(id)
        ? base.filter((value) => value !== id)
        : [...base, id];
    });
  };

  const saveEdit = () => {
    setEditError(null);
    if (!fullName.trim()) {
      setEditError('Full name is required.');
      return;
    }
    if (!employeeCode.trim()) {
      setEditError('Employee code is required.');
      return;
    }
    if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
      setEditError('Enter a valid email address.');
      return;
    }
    update.mutate(
      {
        full_name: fullName.trim(),
        employee_code: employeeCode.trim(),
        email: email.trim(),
        // Never send roles unless the catalogue was actually readable; sending
        // an empty list would silently revoke every role.
        ...(canAssignRoles && canReadRoles ? { roles: roleIds } : {}),
      },
      {
        onSuccess: () => {
          onClose();
          Alert.alert('Employee updated', 'The profile was saved.');
        },
        onError: (error) => setEditError(errorSummary(error)),
      },
    );
  };

  return (
    <ModalSheet
      visible={visible}
      title="Edit employee"
      description="Username, password and account status are not editable here. Saving roles replaces the active assignments and keeps revoked ones in history."
      onClose={onClose}
      footer={
        <>
          {editError ? (
            <ThemedText type="small" style={styles.errorText}>{editError}</ThemedText>
          ) : null}
          <Button
            label={update.isPending ? 'Saving…' : 'Save changes'}
            loading={update.isPending}
            disabled={update.isPending}
            onPress={saveEdit}
          />
        </>
      }
    >
      <TextField label="Full name *" value={fullName} onChangeText={setFullName} />
      <TextField
        label="Employee code *"
        value={employeeCode}
        onChangeText={setEmployeeCode}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <TextField
        label="Email address"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ThemedText type="small" themeColor="textSecondary">
        Changing the email resets verification and triggers a new verification
        email. Leave it blank to remove the address.
      </ThemedText>

      {canAssignRoles ? (
        <View style={styles.roleEditor}>
          <ThemedText type="smallBold">Roles</ThemedText>
          {!canReadRoles ? (
            <ThemedText type="small" themeColor="textSecondary">
              Your account cannot read the role catalogue. Existing roles are
              left unchanged.
            </ThemedText>
          ) : rolesPending ? (
            <ThemedText type="small" themeColor="textSecondary">Loading roles…</ThemedText>
          ) : rolesError ? (
            <ThemedText type="small" style={styles.errorText}>
              {errorSummary(rolesError)}
            </ThemedText>
          ) : (
            roles.map((role) => {
              const checked = roleIds.includes(role.id);
              return (
                <Pressable
                  key={role.id}
                  onPress={() => toggleRole(role.id)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={role.name}
                  accessibilityState={{ checked }}
                  style={[
                    styles.roleOption,
                    {
                      backgroundColor: checked
                        ? theme.backgroundSelected
                        : theme.backgroundElement,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.roleCheck,
                      {
                        borderColor: checked ? theme.primary : theme.backgroundSelected,
                        backgroundColor: checked ? theme.primary : 'transparent',
                      },
                    ]}
                  >
                    {checked ? (
                      <ThemedText type="small" style={styles.roleCheckMark}>✓</ThemedText>
                    ) : null}
                  </View>
                  <View style={styles.roleOptionText}>
                    <ThemedText type="smallBold">{role.name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {role.code}
                    </ThemedText>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Roles are not changed from this form: assigning roles needs
          users.manage_users. Your other edits will not modify them.
        </ThemedText>
      )}
    </ModalSheet>
  );
}

/**
 * Employee detail.
 *
 * `GET /employees/{id}/` is scoped like the list (`employees.view_employee`): an
 * account outside the caller's scope answers 404, which renders as a not-found
 * state. This screen covers the read view plus the account lifecycle; role
 * assignment, scope restrictions and superuser status live in the access
 * workspace it links to for callers holding either of those permissions.
 * Profile editing stays on the web (it needs the role list to replace grants).
 */
export default function EmployeeDetailsScreen() {
  return (
    <RequirePermission permissions={['employees.view_employee']}>
      <EmployeeDetails />
    </RequirePermission>
  );
}

function EmployeeDetails() {
  const params = useLocalSearchParams();
  const rawId = params.id;
  const employeeId = Array.isArray(rawId) ? rawId[0] : rawId;
  const query = useEmployee(employeeId);

  if (query.isPending) {
    return (
      <>
        <Stack.Screen options={{ title: 'Employee' }} />
        <LoadingView label="Loading employee…" />
      </>
    );
  }

  if (query.isError || !query.data) {
    return (
      <>
        <Stack.Screen options={{ title: 'Employee' }} />
        <StateView
          title="Could not load this employee"
          description={
            query.isError
              ? errorMessage(query.error)
              : 'The account no longer exists or is outside your access scope.'
          }
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      </>
    );
  }

  return <EmployeeDetail employee={query.data} />;
}

const styles = StyleSheet.create({
  content: {
    padding: Spacing.three,
    gap: Spacing.three,
    paddingBottom: Spacing.six,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.one,
  },
  chip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.two,
    backgroundColor: 'rgba(128,128,128,0.14)',
  },
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  section: {
    gap: Spacing.one,
  },
  roleChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  roleChip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.one,
    backgroundColor: 'rgba(60,135,247,0.12)',
  },
  roleChipText: {
    color: '#3C87F7',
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
  actions: {
    gap: Spacing.two,
  },
  hint: {
    textAlign: 'center',
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
  errorText: {
    color: '#DC2626',
  },
  roleEditor: {
    gap: Spacing.one,
  },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  roleOptionText: {
    flex: 1,
  },
  roleCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleCheckMark: {
    color: '#ffffff',
    fontWeight: '700',
    lineHeight: 15,
  },
});

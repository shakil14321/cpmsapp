import { router, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { RequirePermission } from '@/components/guards/require-permission';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useCreateEmployee } from '@/features/employees/hooks';
import { useAssignableRoles } from '@/features/rbac/hooks';
import { useTheme } from '@/hooks/use-theme';
import { errorSummary } from '@/lib/api/errors';

const USERNAME_PATTERN = /^[\w.@+-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function FieldError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <ThemedText type="small" style={styles.error}>
      {message}
    </ThemedText>
  );
}

function NewEmployeeForm() {
  const theme = useTheme();
  const { can } = useSession();
  const create = useCreateEmployee();
  const canAssignRoles = can('users.manage_users');
  const rolesQuery = useAssignableRoles(can('roles.view_roles'));

  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!fullName.trim()) next.full_name = 'Full name is required.';
    else if (fullName.trim().length > 150) next.full_name = 'At most 150 characters.';

    if (!employeeCode.trim()) next.employee_code = 'Employee code is required.';
    else if (employeeCode.trim().length > 40) next.employee_code = 'At most 40 characters.';

    if (!username.trim()) next.username = 'Username is required.';
    else if (username.trim().length > 150) next.username = 'At most 150 characters.';
    else if (!USERNAME_PATTERN.test(username.trim())) {
      next.username = 'Use letters, digits and @ . + - _ only (Django username rules).';
    }

    if (password.length < 8) next.password = 'Use at least 8 characters.';

    if (email.trim() && !EMAIL_PATTERN.test(email.trim())) {
      next.email = 'Enter a valid email address.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = () => {
    setFormError(null);
    if (!validate()) return;
    create.mutate(
      {
        full_name: fullName.trim(),
        employee_code: employeeCode.trim(),
        username: username.trim(),
        password,
        email: email.trim() || undefined,
        roles: canAssignRoles ? roleIds : [],
      },
      {
        onSuccess: (employee) => {
          Alert.alert('Employee created', `${employee.full_name} can now sign in.`);
          router.replace(`/employees/${employee.id}` as Href);
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  const toggleRole = (id: string) => {
    setRoleIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'New employee' }} />

      <Card style={styles.card}>
        <ThemedText type="smallBold">Account details</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Creates the account immediately with the password you set. Username and
          employee code must be unique.
        </ThemedText>

        <TextField
          label="Full name *"
          value={fullName}
          onChangeText={setFullName}
          error={errors.full_name}
          autoComplete="name"
        />
        <TextField
          label="Employee code *"
          value={employeeCode}
          onChangeText={setEmployeeCode}
          error={errors.employee_code}
          placeholder="EMP-001"
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <TextField
          label="Username *"
          value={username}
          onChangeText={setUsername}
          error={errors.username}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
        />
        <TextField
          label="Initial password *"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
        />
        <ThemedText type="small" themeColor="textSecondary">
          Share it securely; the employee can change it after signing in.
        </ThemedText>
        <TextField
          label="Email address"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          placeholder="Optional, but needed for invitations and password resets"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
      </Card>

      <Card style={styles.card}>
        <ThemedText type="smallBold">Roles</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Business roles come from Dynamic RBAC and can be combined. Without a
          role the account can sign in but do nothing.
        </ThemedText>
        {!canAssignRoles ? (
          <ThemedText type="small" style={styles.warning}>
            Your account cannot assign roles. The employee is created without
            roles; an administrator can assign them later.
          </ThemedText>
        ) : !can('roles.view_roles') ? (
          <ThemedText type="small" style={styles.warning}>
            Your account cannot read the role catalogue, so roles cannot be
            selected here.
          </ThemedText>
        ) : rolesQuery.isPending ? (
          <ThemedText type="small" themeColor="textSecondary">Loading roles…</ThemedText>
        ) : rolesQuery.isError ? (
          <ThemedText type="small" style={styles.error}>{errorSummary(rolesQuery.error)}</ThemedText>
        ) : (rolesQuery.data ?? []).length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            No active roles are available. Create one under Roles first.
          </ThemedText>
        ) : (
          <View style={styles.roleList}>
            {(rolesQuery.data ?? []).map((role) => {
              const checked = roleIds.includes(role.id);
              return (
                <Pressable
                  key={role.id}
                  onPress={() => toggleRole(role.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  style={[
                    styles.roleRow,
                    { backgroundColor: checked ? theme.backgroundSelected : theme.backgroundElement },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      { borderColor: checked ? '#3C87F7' : theme.backgroundSelected,
                        backgroundColor: checked ? '#3C87F7' : 'transparent' },
                    ]}
                  >
                    {checked ? <ThemedText type="small" style={styles.check}>✓</ThemedText> : null}
                  </View>
                  <View style={styles.roleText}>
                    <ThemedText type="smallBold">{role.name}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">{role.code}</ThemedText>
                    {role.description ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        {role.description}
                      </ThemedText>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>

      {formError ? (
        <View style={styles.alert}>
          <ThemedText type="small" style={styles.alertText}>{formError}</ThemedText>
        </View>
      ) : null}

      <FieldError
        message={
          Object.values(errors)[0] ? 'Fix the highlighted fields before saving.' : null
        }
      />

      <Button
        label={create.isPending ? 'Creating…' : 'Create employee'}
        loading={create.isPending}
        disabled={create.isPending}
        onPress={submit}
      />
    </ScrollView>
  );
}

/** Create an employee account — mirrors the web create page and its payload. */
export default function NewEmployeeScreen() {
  return (
    <RequirePermission permissions={['employees.create_employee']}>
      <NewEmployeeForm />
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
    gap: Spacing.two,
  },
  roleList: {
    gap: Spacing.one,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  roleText: {
    flex: 1,
    gap: 1,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    color: '#ffffff',
    fontWeight: '700',
    lineHeight: 15,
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

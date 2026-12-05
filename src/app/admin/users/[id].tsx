import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ApiErrorState } from '@/components/feedback/api-error-state';
import { StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ActiveBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Accents, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useEmployee } from '@/features/employees/hooks';
import { OptionSheet } from '@/features/rbac/components/option-sheet';
import {
  useAssignableRoles,
  useAssignRole,
  usePermissionCatalogue,
  useRemoveRestriction,
  useRevokeRole,
  useSetRestriction,
  useSetSuperuser,
  useUserEffectiveAccess,
  useUserRestrictions,
  useUserRoles,
} from '@/features/rbac/hooks';
import type { ScopeRestriction, UserRoleAssignment } from '@/features/rbac/types';
import { errorSummary } from '@/lib/api/errors';
import { SCOPE_TYPES, type ScopeType } from '@/lib/api/types';
import { formatDate, humanize } from '@/lib/utils/format';

type EffectiveQuery = ReturnType<typeof useUserEffectiveAccess>;

function scopeLabel(scope: ScopeType): string {
  return (
    SCOPE_TYPES.find((entry) => entry.value === scope)?.label ?? humanize(scope)
  );
}

function scopeDescription(scope: ScopeType): string | undefined {
  return SCOPE_TYPES.find((entry) => entry.value === scope)?.description;
}

/** System-level permissions cannot be restricted per user (backend rejects). */
function isSystemLevel(permissionKey: string): boolean {
  return permissionKey.startsWith('system.');
}

/* -------------------------------------------------------------------------- */
/* Role assignments                                                           */
/* -------------------------------------------------------------------------- */

function RoleAssignments({ userId }: { userId: string }) {
  const { can, user, refreshAccess } = useSession();
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Section gate: the workspace route admits either permission, so each card
  // checks its own rather than trusting the route guard.
  const canManageRoles = can('users.manage_users');
  // Listing roles needs its own permission: `users.manage_users` does not
  // imply `roles.view_roles`, and a picker that 403s is worse than none.
  const canViewRoles = can('roles.view_roles');
  const assignments = useUserRoles(userId, includeRevoked, canManageRoles);
  const roles = useAssignableRoles(canManageRoles && canViewRoles);
  const assign = useAssignRole(userId);
  const revoke = useRevokeRole(userId);

  if (!canManageRoles) {
    return (
      <Card style={styles.card}>
        <ThemedText type="smallBold">Role assignments</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Viewing or changing role grants requires users.manage_users, which your
          account does not hold.
        </ThemedText>
      </Card>
    );
  }

  const refreshOwnAccess = async () => {
    if (userId === user?.id) await refreshAccess();
  };

  const active = (assignments.data ?? []).filter(
    (assignment) => assignment.revoked_at === null,
  );
  const revoked = (assignments.data ?? []).filter(
    (assignment) => assignment.revoked_at !== null,
  );
  const assignedIds = new Set(active.map((assignment) => assignment.role.id));
  const available = (roles.data ?? []).filter((role) => !assignedIds.has(role.id));

  const onAssign = (roleId: string) => {
    const role = available.find((candidate) => candidate.id === roleId);
    setSheetOpen(false);
    assign.mutate(roleId, {
      onSuccess: async () => {
        await refreshOwnAccess();
        Alert.alert(
          'Role assigned',
          `${role?.name ?? 'The role'} is now active for this account.`,
        );
      },
      // 400 (inactive role / already assigned) and 403 (target is a superuser)
      // carry their own explanation — show it verbatim.
      onError: (error) => Alert.alert('Could not assign role', errorSummary(error)),
    });
  };

  const onRevoke = (assignment: UserRoleAssignment) => {
    Alert.alert(
      'Revoke this role?',
      `${assignment.role.name} stops granting its permissions. The assignment stays in history and can be granted again later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke',
          style: 'destructive',
          onPress: () =>
            revoke.mutate(assignment.id, {
              onSuccess: async () => {
                await refreshOwnAccess();
                Alert.alert(
                  'Role revoked',
                  'The assignment is revoked. Revoked assignments remain in the history.',
                );
              },
              // 409 when the revoke would strip the actor's own last
              // role-management permission or strand the last manager.
              onError: (error) =>
                Alert.alert('Could not revoke role', errorSummary(error)),
            }),
        },
      ],
    );
  };

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Role assignments</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Effective permissions are the union of all active role grants, narrowed
        by personal scope restrictions.
      </ThemedText>

      {assignments.isPending ? (
        <ActivityIndicator />
      ) : assignments.isError ? (
        <ApiErrorState
          error={assignments.error}
          onRetry={() => void assignments.refetch()}
          hint="Role assignments require users.manage_users."
        />
      ) : (
        <View style={styles.section}>
          {active.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No active roles — this account can sign in but cannot do anything.
            </ThemedText>
          ) : (
            active.map((assignment) => (
              <View key={assignment.id} style={styles.assignment}>
                <View style={styles.assignmentTitles}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {assignment.role.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {assignment.role.code} · assigned{' '}
                    {formatDate(assignment.created_at)}
                    {assignment.assigned_by_label
                      ? ` by ${assignment.assigned_by_label}`
                      : ''}
                  </ThemedText>
                </View>
                <Button
                  label="Revoke"
                  variant="secondary"
                  disabled={revoke.isPending}
                  onPress={() => onRevoke(assignment)}
                  style={styles.rowButton}
                />
              </View>
            ))
          )}

          {revoked.length > 0 ? (
            <View style={styles.section}>
              <ThemedText type="small" themeColor="textSecondary">
                Revoked
              </ThemedText>
              {revoked.map((assignment) => (
                <View key={assignment.id} style={styles.assignment}>
                  <View style={styles.assignmentTitles}>
                    <ThemedText
                      type="small"
                      themeColor="textSecondary"
                      numberOfLines={1}
                    >
                      {assignment.role.name}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      revoked{' '}
                      {assignment.revoked_at
                        ? formatDate(assignment.revoked_at)
                        : '—'}
                    </ThemedText>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <Pressable
            onPress={() => setIncludeRevoked((current) => !current)}
            accessibilityRole="button"
            accessibilityLabel={
              includeRevoked
                ? 'Hide revoked assignments'
                : 'Show revoked assignments'
            }
          >
            <ThemedText type="small" style={styles.link}>
              {includeRevoked ? 'Hide revoked assignments' : 'Show revoked assignments'}
            </ThemedText>
          </Pressable>
        </View>
      )}

      {!canViewRoles ? (
        <ThemedText type="small" themeColor="textSecondary">
          Loading role options requires roles.view_roles. You can still revoke an
          existing assignment.
        </ThemedText>
      ) : roles.isError ? (
        <ApiErrorState
          error={roles.error}
          onRetry={() => void roles.refetch()}
          hint="Role options could not be loaded."
        />
      ) : (
        <Button
          label={
            roles.isPending
              ? 'Loading roles…'
              : available.length === 0
                ? 'No roles left to assign'
                : 'Assign role'
          }
          variant="secondary"
          disabled={roles.isPending || assign.isPending || available.length === 0}
          onPress={() => setSheetOpen(true)}
        />
      )}

      <OptionSheet
        visible={sheetOpen}
        title="Assign a role"
        description="Only active roles are listed. Assigning a role cannot be undone, only revoked."
        options={available.map((role) => ({
          value: role.id,
          label: `${role.name} · ${role.code}`,
          description: role.is_system ? 'System role' : undefined,
        }))}
        onSelect={onAssign}
        onClose={() => setSheetOpen(false)}
        emptyLabel="Every active role is already assigned to this account."
      />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Scope restrictions                                                         */
/* -------------------------------------------------------------------------- */

function ScopeRestrictions({ userId }: { userId: string }) {
  const { can, user, refreshAccess } = useSession();
  const canManageScopes = can('scopes.manage_user_restrictions');
  const restrictions = useUserRestrictions(userId, canManageScopes);
  const canReadCatalogue = can('permissions.view_permissions');
  const catalogue = usePermissionCatalogue(
    canManageScopes && canReadCatalogue,
  );
  const setRestriction = useSetRestriction(userId);
  const removeRestriction = useRemoveRestriction(userId);

  const [step, setStep] = useState<'permission' | 'scope' | null>(null);
  const [permissionKey, setPermissionKey] = useState<string | null>(null);

  if (!canManageScopes) {
    return (
      <Card style={styles.card}>
        <ThemedText type="smallBold">Scope restrictions</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Reading or changing personal scope restrictions requires
          scopes.manage_user_restrictions, which your account does not hold.
        </ThemedText>
      </Card>
    );
  }

  const permissions = (catalogue.data ?? []).filter(
    (permission) =>
      permission.supported_scopes.length > 0 && !isSystemLevel(permission.key),
  );
  const selected =
    permissions.find((permission) => permission.key === permissionKey) ?? null;

  const closeSheet = () => {
    setStep(null);
    setPermissionKey(null);
  };

  const refreshOwnAccess = async () => {
    if (userId === user?.id) await refreshAccess();
  };

  const applyScope = (scope: ScopeType) => {
    if (!permissionKey) return;
    // Upsert replaces the row, so carry existing options over instead of
    // silently resetting them to `{}`.
    const existing = (restrictions.data ?? []).find(
      (restriction) => restriction.permission_key === permissionKey,
    );
    const key = permissionKey;
    closeSheet();
    setRestriction.mutate(
      { permission: key, scope, options: existing?.options },
      {
        onSuccess: async () => {
          await refreshOwnAccess();
          Alert.alert(
            'Restriction saved',
            `${key} is now limited to ${scopeLabel(scope)} for this account.`,
          );
        },
        // 400 covers an unsupported scope or a system-level permission.
        onError: (error) =>
          Alert.alert('Could not save restriction', errorSummary(error)),
      },
    );
  };

  const onRemove = (restriction: ScopeRestriction) => {
    Alert.alert(
      'Remove this restriction?',
      `${restriction.permission.name} falls back to the scope its roles grant, which is usually wider.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () =>
            removeRestriction.mutate(restriction.permission_key, {
              onSuccess: async () => {
                await refreshOwnAccess();
                Alert.alert('Restriction removed', 'The account uses its role grants again.');
              },
              onError: (error) =>
                Alert.alert('Could not remove restriction', errorSummary(error)),
            }),
        },
      ],
    );
  };

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Scope restrictions</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Restrictions can only narrow what roles already grant — they never add
        access.
      </ThemedText>

      {restrictions.isPending ? (
        <ActivityIndicator />
      ) : restrictions.isError ? (
        <ApiErrorState
          error={restrictions.error}
          onRetry={() => void restrictions.refetch()}
          hint="Restrictions require scopes.manage_user_restrictions."
        />
      ) : (restrictions.data ?? []).length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          No personal restrictions — this account uses its role scopes as-is.
        </ThemedText>
      ) : (
        (restrictions.data ?? []).map((restriction) => (
          <View key={restriction.id} style={styles.assignment}>
            <View style={styles.assignmentTitles}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {restriction.permission.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {restriction.permission_key} · {scopeLabel(restriction.scope)}
              </ThemedText>
              {Object.keys(restriction.options).length > 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  options {JSON.stringify(restriction.options)}
                </ThemedText>
              ) : null}
            </View>
            <Button
              label="Remove"
              variant="secondary"
              disabled={removeRestriction.isPending}
              onPress={() => onRemove(restriction)}
              style={styles.rowButton}
            />
          </View>
        ))
      )}

      {!canReadCatalogue ? (
        <ThemedText type="small" themeColor="textSecondary">
          Choosing a permission requires permissions.view_permissions.
        </ThemedText>
      ) : catalogue.isError ? (
        <ApiErrorState
          error={catalogue.error}
          onRetry={() => void catalogue.refetch()}
          hint="The permission catalogue could not be loaded."
        />
      ) : (
        <Button
          label={catalogue.isPending ? 'Loading permissions…' : 'Add or change restriction'}
          variant="secondary"
          disabled={
            catalogue.isPending || setRestriction.isPending || permissions.length === 0
          }
          onPress={() => setStep('permission')}
        />
      )}

      <OptionSheet
        visible={step !== null}
        title={step === 'scope' ? 'Choose a scope' : 'Choose a permission'}
        description={
          step === 'scope'
            ? selected
              ? `${selected.key} supports ${selected.supported_scopes.length} scope(s).`
              : undefined
            : 'Only permissions that support scoping are listed.'
        }
        options={
          step === 'scope'
            ? (selected?.supported_scopes ?? []).map((scope) => ({
                value: scope,
                label: scopeLabel(scope),
                description: scopeDescription(scope),
              }))
            : permissions.map((permission) => ({
                value: permission.key,
                label: permission.key,
                description: permission.name,
              }))
        }
        onSelect={(value) => {
          if (step === 'scope') {
            applyScope(value as ScopeType);
            return;
          }
          setPermissionKey(value);
          setStep('scope');
        }}
        onClose={closeSheet}
        emptyLabel="No restrictable permissions in the catalogue."
      />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Effective access (read-only)                                               */
/* -------------------------------------------------------------------------- */

function EffectiveAccess({
  permitted,
  query,
}: {
  permitted: boolean;
  query: EffectiveQuery;
}) {
  const permissions = Object.entries(query.data?.permissions ?? {}).sort(
    ([left], [right]) => left.localeCompare(right),
  );
  const restrictions = Object.entries(query.data?.restrictions ?? {});

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Effective access</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        The snapshot the backend resolves for this account right now.
      </ThemedText>

      {!permitted ? (
        <ThemedText type="small" themeColor="textSecondary">
          You can read your own snapshot; reading somebody else&apos;s requires
          users.view_effective_permissions.
        </ThemedText>
      ) : query.isPending ? (
        <ActivityIndicator />
      ) : query.isError ? (
        <ApiErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          hint="The backend may also deny this for accounts outside your scope."
        />
      ) : (
        <View style={styles.section}>
          <ThemedText type="small" themeColor="textSecondary">
            {query.data?.is_superuser
              ? 'Superuser — bypasses every permission check.'
              : `${permissions.length} granted permission(s).`}
          </ThemedText>

          {permissions.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              No permissions resolved.
            </ThemedText>
          ) : (
            permissions.map(([key, grants]) => (
              <View key={key} style={styles.permissionRow}>
                <ThemedText type="small" style={styles.permissionKey}>
                  {key}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {grants.map((grant) => scopeLabel(grant.scope)).join(', ')}
                </ThemedText>
              </View>
            ))
          )}

          {restrictions.length > 0 ? (
            <View style={styles.section}>
              <ThemedText type="small" themeColor="textSecondary">
                Restriction overrides
              </ThemedText>
              {restrictions.map(([key, restriction]) => (
                <View key={key} style={styles.permissionRow}>
                  <ThemedText type="small" style={styles.permissionKey}>
                    {key}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {scopeLabel(restriction.scope)}
                  </ThemedText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Superuser                                                                  */
/* -------------------------------------------------------------------------- */

function SuperuserSection({
  userId,
  current,
}: {
  userId: string;
  current: boolean | undefined;
}) {
  const { can, isSuperuser, user, refreshAccess } = useSession();
  const mutation = useSetSuperuser(userId);

  // The backend checks `system.manage_superusers` *and* that the actor is a
  // superuser, so holding the permission alone is not enough to offer this.
  const allowed = isSuperuser && can('system.manage_superusers');

  if (!allowed) {
    return (
      <Card style={styles.card}>
        <ThemedText type="smallBold">Superuser</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Changing superuser status needs the system.manage_superusers permission
          on a superuser account; the backend requires both.
        </ThemedText>
        {current !== undefined ? (
          <ThemedText type="small">
            Currently {current ? 'a superuser' : 'not a superuser'}.
          </ThemedText>
        ) : null}
      </Card>
    );
  }

  const known = current !== undefined;

  const toggle = () => {
    const next = !current;
    Alert.alert(
      next ? 'Grant superuser?' : 'Remove superuser?',
      next
        ? 'This account will bypass every permission check in the backend.'
        : 'The account keeps its RBAC roles but loses the blanket bypass. The backend refuses to remove the last active superuser.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: next ? 'Grant' : 'Remove',
          style: next ? 'default' : 'destructive',
          onPress: () =>
            mutation.mutate(next, {
              onSuccess: async (result) => {
                // Demoting yourself invalidates your own snapshot.
                if (userId === user?.id) await refreshAccess();
                Alert.alert(
                  'Superuser updated',
                  result.is_superuser
                    ? 'This account is now a superuser.'
                    : 'Superuser access removed. RBAC roles still apply.',
                );
              },
              // 409 when this is the last active superuser.
              onError: (error) =>
                Alert.alert('Could not change superuser', errorSummary(error)),
            }),
        },
      ],
    );
  };

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">Superuser</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Granting superuser bypasses RBAC entirely. The backend refuses to remove
        the last active superuser.
      </ThemedText>
      <ThemedText type="small">
        {known
          ? `Currently ${current ? 'a superuser' : 'not a superuser'}.`
          : 'Current state unavailable — it comes from the effective-access snapshot.'}
      </ThemedText>
      <Button
        label={
          mutation.isPending
            ? 'Saving…'
            : current
              ? 'Remove superuser'
              : 'Grant superuser'
        }
        variant={current ? 'danger' : 'secondary'}
        loading={mutation.isPending}
        disabled={!known || mutation.isPending}
        onPress={toggle}
      />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Screen                                                                     */
/* -------------------------------------------------------------------------- */

function Workspace({ userId }: { userId: string }) {
  const { can, user } = useSession();
  const canViewEmployee = can('employees.view_employee');
  const employee = useEmployee(canViewEmployee ? userId : undefined);

  // Self always resolves; somebody else's snapshot needs the permission.
  const canViewEffective =
    userId === user?.id || can('users.view_effective_permissions');
  const effective = useUserEffectiveAccess(userId, canViewEffective);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen
        options={{ title: employee.data?.full_name ?? 'User access' }}
      />

      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.assignmentTitles}>
            <ThemedText type="subtitle">
              {employee.data?.full_name ?? 'Access for this account'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {employee.data
                ? `${employee.data.employee_code} · ${employee.data.username}`
                : `User ${userId.slice(0, 8)}…`}
            </ThemedText>
          </View>
          {employee.data ? <ActiveBadge active={employee.data.is_active} /> : null}
        </View>
        {employee.isError ? (
          <ApiErrorState
            error={employee.error}
            hint="The employee record is scoped by employees.view_employee; access management does not depend on it."
          />
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          The backend resolves effective access on every request — this screen
          only edits the inputs.
        </ThemedText>
      </Card>

      <RoleAssignments userId={userId} />
      <ScopeRestrictions userId={userId} />
      <EffectiveAccess permitted={canViewEffective} query={effective} />
      <SuperuserSection userId={userId} current={effective.data?.is_superuser} />
    </ScrollView>
  );
}

/**
 * RBAC access workspace for one account.
 *
 * Reached from the employee detail screen, mirroring the web route
 * `/admin/users/:userId`. Each section re-checks its own permission and reports
 * the backend's 403 and 404/400-with-unknown-user separately, because "you may
 * not" and "no such account" are different problems for an administrator.
 *
 * Role/permission/department CRUD, the permission-matrix editor, invitations and
 * the audit log are deliberately out of scope for this phase.
 */
export default function UserAccessScreen() {
  const params = useLocalSearchParams();
  const rawId = params.id;
  const userId = Array.isArray(rawId) ? rawId[0] : rawId;

  return (
    <RequirePermission
      permissions={['users.manage_users', 'scopes.manage_user_restrictions']}
    >
      {userId ? (
        <Workspace userId={userId} />
      ) : (
        <StateView
          title="Invalid user link"
          description="This screen needs the account id it manages."
        />
      )}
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
  section: {
    gap: Spacing.two,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  assignment: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  assignmentTitles: {
    flex: 1,
    gap: Spacing.half,
  },
  rowButton: {
    minWidth: 96,
  },
  link: {
    color: Accents.blue.color,
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  permissionKey: {
    flex: 1,
  },
});

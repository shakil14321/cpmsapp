import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ApiErrorState } from '@/components/feedback/api-error-state';
import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ActiveBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceRow } from '@/components/ui/choice-row';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import {
  useDeleteRole,
  usePermissionCatalogue,
  useRole,
  useRoleHistory,
  useRoleUsers,
  useSetRoleActive,
  useSetRolePermissions,
  useUpdateRole,
} from '@/features/rbac/hooks';
import type {
  Permission,
  Role,
  RolePermissionInput,
} from '@/features/rbac/types';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, errorSummary, normalizeError } from '@/lib/api/errors';
import { SCOPE_TYPES, type ScopeType } from '@/lib/api/types';
import { formatDate, humanize } from '@/lib/utils/format';

const TABS = [
  { value: 'permissions', label: 'Permissions' },
  { value: 'users', label: 'Users' },
  { value: 'history', label: 'History' },
  { value: 'settings', label: 'Settings' },
] as const;

type Tab = (typeof TABS)[number]['value'];

function scopeLabel(scope: ScopeType): string {
  return SCOPE_TYPES.find((entry) => entry.value === scope)?.label ?? humanize(scope);
}

/** Permission editor: one scope per granted permission, grouped by module. */
function PermissionMatrix({ roleId }: { roleId: string }) {
  const theme = useTheme();
  const { can } = useSession();
  const canManage = can('roles.manage_roles');
  const canReadCatalogue = can('permissions.view_permissions');
  const role = useRole(roleId);
  const catalogue = usePermissionCatalogue(canReadCatalogue);
  const save = useSetRolePermissions(roleId);

  // Pending edits layered over the saved grants. `null` is a tombstone for a
  // saved grant the user removed, so the draft can be cleared without an effect
  // when the role refetches.
  const [edits, setEdits] = useState<Map<string, RolePermissionInput | null>>(
    () => new Map(),
  );
  const [query, setQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Saved grants; options are carried through unchanged so saving never
  // silently clears scope options.
  const saved = useMemo(
    () =>
      new Map<string, RolePermissionInput>(
        (role.data?.permissions ?? []).map((grant) => [
          grant.permission.key,
          {
            permission: grant.permission.key,
            scope: grant.scope,
            options: grant.options,
          },
        ]),
      ),
    [role.data],
  );

  const current = useMemo(() => {
    const next = new Map(saved);
    for (const [key, value] of edits) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    return next;
  }, [edits, saved]);

  const dirty = useMemo(() => {
    if (edits.size === 0) return false;
    if (current.size !== saved.size) return true;
    for (const [key, entry] of current) {
      const original = saved.get(key);
      if (!original || original.scope !== entry.scope) return true;
    }
    return false;
  }, [current, edits.size, saved]);

  const permissions = catalogue.data ?? [];
  const modules = useMemo(
    () => Array.from(new Set(permissions.map((permission) => permission.module))).sort(),
    [permissions],
  );

  const visible = permissions.filter((permission) => {
    const text = `${permission.key} ${permission.name}`.toLowerCase();
    return (
      (!moduleFilter || permission.module === moduleFilter) &&
      text.includes(query.trim().toLowerCase())
    );
  });

  if (role.isPending || (canReadCatalogue && catalogue.isPending)) {
    return <ActivityIndicator />;
  }
  if (role.isError) {
    return (
      <ApiErrorState
        error={role.error}
        onRetry={() => void role.refetch()}
        hint="Role permissions could not be loaded."
      />
    );
  }
  if (canReadCatalogue && catalogue.isError) {
    return (
      <ApiErrorState
        error={catalogue.error}
        onRetry={() => void catalogue.refetch()}
        hint="The permission catalogue requires permissions.view_permissions."
      />
    );
  }

  const toggle = (permission: Permission) => {
    if (!canManage) return;
    setSaveError(null);
    setEdits((previous) => {
      const next = new Map(previous);
      if (current.has(permission.key)) {
        if (saved.has(permission.key)) next.set(permission.key, null);
        else next.delete(permission.key);
      } else {
        const scope = permission.supported_scopes[0];
        if (!scope) return next;
        next.set(permission.key, { permission: permission.key, scope });
      }
      return next;
    });
  };

  const setScope = (permission: Permission, scope: ScopeType) => {
    setSaveError(null);
    setEdits((previous) => {
      const next = new Map(previous);
      const existing = current.get(permission.key);
      next.set(permission.key, {
        permission: permission.key,
        scope,
        options: existing?.options,
      });
      return next;
    });
  };

  const submit = () => {
    if (!dirty) return;
    setSaveError(null);
    save.mutate(Array.from(current.values()), {
      onSuccess: () => {
        setEdits(new Map());
        Alert.alert('Permissions saved', 'The role grants were replaced.');
      },
      onError: (error) => setSaveError(errorSummary(error)),
    });
  };

  return (
    <View style={styles.stack}>
      <ThemedText type="small" themeColor="textSecondary">
        Select each permission the role should grant and choose one scope. An
        empty selection means the role grants nothing. Only scopes the backend
        supports for that permission are offered.
      </ThemedText>

      {!canReadCatalogue ? (
        <ThemedText type="small" style={styles.warning}>
          Reading the permission catalogue requires permissions.view_permissions.
          The existing grants are shown below.
        </ThemedText>
      ) : null}

      <TextField
        label="Search permissions"
        value={query}
        onChangeText={setQuery}
        placeholder="Key or name…"
        autoCapitalize="none"
        autoCorrect={false}
      />

      {modules.length > 0 ? (
        <ChoiceRow
          label="Module"
          options={[
            { value: '__all', label: 'All modules' },
            ...modules.map((module) => ({ value: module, label: module })),
          ]}
          value={moduleFilter ?? '__all'}
          onChange={(value) => setModuleFilter(value === '__all' ? null : value)}
        />
      ) : null}

      {(role.data?.permissions ?? []).length > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Currently granted:{' '}
          {(role.data?.permissions ?? [])
            .map((grant) => `${grant.permission.key} (${scopeLabel(grant.scope)})`)
            .join(', ')}
        </ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          This role currently grants no permissions.
        </ThemedText>
      )}

      {permissions.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {canReadCatalogue
            ? 'The permission catalogue is empty.'
            : 'Catalogue unavailable.'}
        </ThemedText>
      ) : (
        visible.map((permission) => {
          const entry = current.get(permission.key);
          const checked = Boolean(entry);
          return (
            <View
              key={permission.id}
              style={[
                styles.permissionRow,
                { backgroundColor: checked ? theme.backgroundSelected : theme.backgroundElement },
              ]}
            >
              <Pressable
                onPress={() => toggle(permission)}
                disabled={!canManage}
                accessibilityRole="checkbox"
                accessibilityState={{ checked, disabled: !canManage }}
                style={styles.permissionHeader}
              >
                <View
                  style={[
                    styles.checkbox,
                    {
                      borderColor: checked ? '#3C87F7' : theme.backgroundSelected,
  backgroundColor: checked ? '#3C87F7' : 'transparent',
                    },
                  ]}
                >
                  {checked ? <ThemedText type="small" style={styles.check}>✓</ThemedText> : null}
                </View>
                <View style={styles.permissionText}>
                  <ThemedText type="smallBold">{permission.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {permission.key} · {permission.module} / {permission.action}
                  </ThemedText>
                  {permission.description ? (
                    <ThemedText type="small" themeColor="textSecondary">
                      {permission.description}
                    </ThemedText>
                  ) : null}
                </View>
              </Pressable>

              {checked && permission.supported_scopes.length > 0 ? (
                <ChoiceRow
                  label="Scope"
                  options={permission.supported_scopes.map((scope) => ({
                    value: scope,
                    label: scopeLabel(scope),
                  }))}
                  value={entry?.scope}
                  onChange={(scope) => setScope(permission, scope)}
                  disabled={!canManage}
                />
              ) : null}
              {checked && permission.supported_scopes.length === 0 ? (
                <ThemedText type="small" style={styles.warning}>
                  This permission supports no scope; grants will be rejected.
                </ThemedText>
              ) : null}
            </View>
          );
        })
      )}

      {saveError ? (
        <ThemedText type="small" style={styles.errorText}>{saveError}</ThemedText>
      ) : null}

      {canManage ? (
        <Button
          label={save.isPending ? 'Saving…' : 'Save permissions'}
          loading={save.isPending}
          disabled={save.isPending || !dirty}
          onPress={submit}
        />
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Changing role grants requires roles.manage_roles.
        </ThemedText>
      )}
    </View>
  );
}

function RoleUsers({ roleId }: { roleId: string }) {
  const query = useRoleUsers(roleId);

  if (query.isPending) return <ActivityIndicator />;
  if (query.isError) {
    return (
      <ApiErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        hint="Assigned users could not be loaded."
      />
    );
  }
  if ((query.data ?? []).length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        No active user holds this role.
      </ThemedText>
    );
  }

  return (
    <View style={styles.stack}>
      {(query.data ?? []).map((entry) => (
        <Card key={entry.id} style={styles.rowCard}>
          <View style={styles.rowHeader}>
            <View style={styles.rowTitles}>
              <ThemedText type="smallBold">{entry.user_label}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {entry.employee_code} · {entry.user_email || 'no email'}
              </ThemedText>
            </View>
            <ActiveBadge active={entry.user_is_active} />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Assigned {formatDate(entry.created_at)}
            {entry.assigned_by_label ? ` by ${entry.assigned_by_label}` : ''}
          </ThemedText>
        </Card>
      ))}
    </View>
  );
}

function RoleHistory({ roleId }: { roleId: string }) {
  const query = useRoleHistory(roleId);

  if (query.isPending) return <ActivityIndicator />;
  if (query.isError) {
    return (
      <ApiErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        hint="Role history requires permissions.view_change_history."
      />
    );
  }
  if ((query.data ?? []).length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        No recorded changes for this role.
      </ThemedText>
    );
  }

  return (
    <View style={styles.stack}>
      {(query.data ?? []).map((entry) => (
        <Card key={entry.id} style={styles.rowCard}>
          <ThemedText type="smallBold">{humanize(entry.action)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {entry.actor_label ?? 'system'} · {formatDate(entry.created_at)}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {entry.target_type}
            {entry.target_id ? ` · ${entry.target_id}` : ''}
          </ThemedText>
        </Card>
      ))}
    </View>
  );
}

function RoleSettings({ roleId }: { roleId: string }) {
  const { can } = useSession();
  const canManage = can('roles.manage_roles');
  const role = useRole(roleId);

  if (role.isPending) return <ActivityIndicator />;
  if (role.isError) {
    return (
      <ApiErrorState
        error={role.error}
        onRetry={() => void role.refetch()}
        hint="Role settings could not be loaded."
      />
    );
  }
  if (!role.data) return null;

  return (
    <RoleSettingsForm
      key={`${role.data.id}:${role.data.name}:${role.data.description}`}
      role={role.data}
      canManage={canManage}
    />
  );
}

function RoleSettingsForm({
  role,
  canManage,
}: {
  role: Role;
  canManage: boolean;
}) {
  const update = useUpdateRole(role.id);
  const setActive = useSetRoleActive();
  const remove = useDeleteRole();

  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const save = () => {
    setError(null);
    if (!name.trim()) {
      setError('Role name is required.');
      return;
    }
    update.mutate(
      { name: name.trim(), description: description.trim() },
      {
        onSuccess: () => Alert.alert('Role updated', 'The role settings were saved.'),
        onError: (caught) => {
          setError(errorSummary(caught));
          const field = normalizeError(caught).fieldErrors.name?.[0];
          if (field) setError(field);
        },
      },
    );
  };

  return (
    <View style={styles.stack}>
      <Card style={styles.rowCard}>
        <ThemedText type="small" themeColor="textSecondary">
          Code: {role.code} · {role.is_system ? 'System role' : 'Custom role'}
        </ThemedText>
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          editable={canManage}
        />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          editable={canManage}
          maxLength={500}
        />
        {error ? (
          <ThemedText type="small" style={styles.errorText}>{error}</ThemedText>
        ) : null}
        {canManage ? (
          <Button
            label={update.isPending ? 'Saving…' : 'Save settings'}
            loading={update.isPending}
            onPress={save}
          />
        ) : (
          <ThemedText type="small" themeColor="textSecondary">
            Editing a role requires roles.manage_roles.
          </ThemedText>
        )}
      </Card>

      <Card style={styles.rowCard}>
        <ThemedText type="smallBold">Lifecycle</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Deactivating stops the role from granting anything without deleting its
          permissions or history. System roles cannot be deactivated.
        </ThemedText>
        <Button
          label={role.is_active ? 'Deactivate role' : 'Activate role'}
          variant={role.is_active ? 'secondary' : 'primary'}
          disabled={!canManage || role.is_system || setActive.isPending}
          onPress={() =>
            setActive.mutate(
              { id: role.id, active: !role.is_active },
              {
                onError: (caught) =>
                  Alert.alert('Could not change role state', errorSummary(caught)),
              },
            )
          }
        />
        <Button
          label="Delete role"
          variant="danger"
          disabled={!canManage || role.is_system || role.assigned_user_count > 0}
          onPress={() => setDeleteOpen(true)}
        />
        {role.assigned_user_count > 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            {role.assigned_user_count} user(s) still hold this role. Revoke it
            from them before deleting.
          </ThemedText>
        ) : null}
      </Card>

      <ModalSheet
        visible={deleteOpen}
        title="Delete this role?"
        description="Deleting is permanent. Deactivate the role instead to preserve it for audits."
        onClose={() => setDeleteOpen(false)}
        footer={
          <Button
            label="Delete permanently"
            variant="danger"
            onPress={() =>
              remove.mutate(role.id, {
                onSuccess: () => {
                  setDeleteOpen(false);
                  Alert.alert('Role deleted', 'The role was removed.');
                },
                onError: (caught) =>
                  Alert.alert('Could not delete role', errorSummary(caught)),
              })
            }
          />
        }
      >
        <ThemedText type="small">
          This removes {role.name} and all of its grants.
        </ThemedText>
      </ModalSheet>
    </View>
  );
}

function RoleDetail({ roleId }: { roleId: string }) {
  const role = useRole(roleId);
  const [tab, setTab] = useState<Tab>('permissions');

  if (role.isPending) {
    return (
      <>
        <Stack.Screen options={{ title: 'Role' }} />
        <LoadingView label="Loading role…" />
      </>
    );
  }
  if (role.isError || !role.data) {
    return (
      <>
        <Stack.Screen options={{ title: 'Role' }} />
        <StateView
          title="Could not load this role"
          description={role.isError ? errorMessage(role.error) : 'The role no longer exists.'}
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void role.refetch()}
            style={styles.retry}
          />
        </StateView>
      </>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: role.data.name }} />
      <Card style={styles.rowCard}>
        <View style={styles.rowHeader}>
          <View style={styles.rowTitles}>
            <ThemedText type="subtitle">{role.data.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {role.data.code} · {role.data.is_system ? 'System role' : 'Custom role'}
            </ThemedText>
            {role.data.description ? (
              <ThemedText type="small" themeColor="textSecondary">
                {role.data.description}
              </ThemedText>
            ) : null}
          </View>
          <ActiveBadge active={role.data.is_active} />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {role.data.permissions.length} permission(s) · {role.data.assigned_user_count} active user(s)
        </ThemedText>
      </Card>

      <ChoiceRow options={TABS} value={tab} onChange={(next) => setTab(next as Tab)} />

      {tab === 'permissions' ? <PermissionMatrix roleId={roleId} /> : null}
      {tab === 'users' ? <RoleUsers roleId={roleId} /> : null}
      {tab === 'history' ? <RoleHistory roleId={roleId} /> : null}
      {tab === 'settings' ? <RoleSettings roleId={roleId} /> : null}
    </ScrollView>
  );
}

/** Role detail with its permission matrix, holders, audit history and lifecycle. */
export default function RoleDetailsScreen() {
  const params = useLocalSearchParams();
  const raw = params.id;
  const roleId = Array.isArray(raw) ? raw[0] : raw;

  return (
    <RequirePermission permissions={['roles.view_roles']}>
      {roleId ? (
        <RoleDetail roleId={roleId} />
      ) : (
        <StateView title="Invalid role link" description="No role was selected." />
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
  stack: {
    gap: Spacing.two,
  },
  rowCard: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowTitles: {
    flex: 1,
    gap: 2,
  },
  permissionRow: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
    gap: Spacing.two,
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  permissionText: {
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
  errorText: {
    color: '#DC2626',
  },
  warning: {
    color: '#B45309',
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
});

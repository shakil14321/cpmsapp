import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';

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
  useCreatePermission,
  usePermissions,
  useSetPermissionActive,
  useUpdatePermission,
} from '@/features/rbac/hooks';
import type { Permission } from '@/features/rbac/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import {
  SCOPE_TYPES,
  type ScopeType,
} from '@/lib/api/types';
import { formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 50;

function scopeLabel(scope: ScopeType): string {
  return SCOPE_TYPES.find((entry) => entry.value === scope)?.label ?? scope;
}

function PermissionRow({
  permission,
  canManage,
  pending,
  onEdit,
  onToggle,
}: {
  permission: Permission;
  canManage: boolean;
  pending: boolean;
  onEdit: () => void;
  onToggle: () => void;
}) {
  return (
    <Card style={styles.row}>
      <View style={styles.rowHeader}>
        <View style={styles.rowTitles}>
          <ThemedText type="smallBold">{permission.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {permission.key}
          </ThemedText>
        </View>
        <ActiveBadge active={permission.is_active} />
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {permission.module} / {permission.action}
        {permission.is_system ? ' · system' : ' · custom'}
      </ThemedText>
      {permission.description ? (
        <ThemedText type="small" themeColor="textSecondary">
          {permission.description}
        </ThemedText>
      ) : null}
      <ThemedText type="small" themeColor="textSecondary">
        Scopes:{' '}
        {permission.supported_scopes.length > 0
          ? permission.supported_scopes.map(scopeLabel).join(', ')
          : 'none — cannot be granted'}
      </ThemedText>
      {canManage ? (
        <View style={styles.rowActions}>
          <Button
            label="Edit metadata"
            variant="secondary"
            onPress={onEdit}
            style={styles.actionButton}
          />
          <Button
            label={permission.is_active ? 'Deactivate' : 'Activate'}
            variant={permission.is_active ? 'danger' : 'secondary'}
            disabled={pending || permission.is_system}
            onPress={onToggle}
            style={styles.actionButton}
          />
        </View>
      ) : null}
      {canManage && permission.is_system ? (
        <ThemedText type="small" themeColor="textSecondary">
          System permissions cannot be deactivated. Their key and scope support
          are owned by the backend.
        </ThemedText>
      ) : null}
    </Card>
  );
}

function PermissionsAdmin() {
  const theme = useTheme();
  const { can } = useSession();
  const canManage = can('permissions.manage_permissions');
  const [search, setSearch] = useState('');
  const [module, setModule] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<Permission | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [key, setKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scopes, setScopes] = useState<ScopeType[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering: 'module',
      search: debouncedSearch || undefined,
      module: module || undefined,
    }),
    [page, debouncedSearch, module],
  );

  const query = usePermissions(params);
  const create = useCreatePermission();
  const update = useUpdatePermission();
  const setActive = useSetPermissionActive();

  const permissions = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const modules = useMemo(
    () => Array.from(new Set(permissions.map((permission) => permission.module))).sort(),
    [permissions],
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const resetForm = () => {
    setKey('');
    setName('');
    setDescription('');
    setScopes([]);
    setFormError(null);
  };

  const startEdit = (permission: Permission) => {
    setEditing(permission);
    setName(permission.name);
    setDescription(permission.description);
    setFormError(null);
  };

  const submitCreate = () => {
    setFormError(null);
    if (!key.trim() || !name.trim()) {
      setFormError('Key and name are required.');
      return;
    }
    if (scopes.length === 0) {
      setFormError('Choose at least one supported scope, or the permission can never be granted.');
      return;
    }
    create.mutate(
      {
        key: key.trim(),
        name: name.trim(),
        description: description.trim(),
        supported_scopes: scopes,
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          resetForm();
          Alert.alert('Permission created', 'It can now be granted through a role.');
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  const submitEdit = () => {
    if (!editing) return;
    setFormError(null);
    if (!name.trim()) {
      setFormError('Name is required.');
      return;
    }
    update.mutate(
      {
        id: editing.id,
        input: { name: name.trim(), description: description.trim() },
      },
      {
        onSuccess: () => {
          setEditing(null);
          Alert.alert('Permission updated', 'The metadata was saved.');
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  const toggleScope = (scope: ScopeType) => {
    setScopes((current) =>
      current.includes(scope)
        ? current.filter((value) => value !== scope)
        : [...current, scope],
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Permissions' }} />

      <View style={styles.toolbar}>
        <TextField
          label="Search"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Key, name or module…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {modules.length > 0 ? (
          <ChoiceRow
            label="Module"
            options={[
              { value: '__all', label: 'All modules' },
              ...modules.map((entry) => ({ value: entry, label: entry })),
            ]}
            value={module ?? '__all'}
            onChange={(value) => {
              setModule(value === '__all' ? null : value);
              setPage(1);
            }}
          />
        ) : null}
        <View style={styles.toolbarRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {query.data ? `${formatNumber(count)} permission${count === 1 ? '' : 's'}` : 'Loading…'}
          </ThemedText>
          {canManage ? (
            <Button
              label="New permission"
              onPress={() => {
                resetForm();
                setCreateOpen(true);
              }}
            />
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Permissions are the catalogue roles grant. Keys and module/action are
          defined by the backend; the mobile app only edits display metadata.
        </ThemedText>
      </View>

      {query.isPending ? (
        <LoadingView label="Loading permissions…" />
      ) : query.isError ? (
        <StateView title="Could not load permissions" description={errorMessage(query.error)}>
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={permissions}
          keyExtractor={(permission) => permission.id}
          renderItem={({ item }) => (
            <PermissionRow
              permission={item}
              canManage={canManage}
              pending={setActive.isPending}
              onEdit={() => startEdit(item)}
              onToggle={() =>
                setActive.mutate(
                  { id: item.id, active: !item.is_active },
                  {
                    onError: (error) =>
                      Alert.alert('Could not change permission state', errorSummary(error)),
                  },
                )
              }
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title="No permissions match"
                description="Adjust the search or module filter."
              />
            </View>
          }
          ListFooterComponent={
            count > 0 ? (
              <View style={styles.pagination}>
                <Button
                  label="Previous"
                  variant="secondary"
                  disabled={page <= 1 || query.isFetching}
                  onPress={() => setPage((current) => Math.max(1, current - 1))}
                  style={styles.pageButton}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Page {page} of {totalPages}
                </ThemedText>
                <Button
                  label="Next"
                  variant="secondary"
                  disabled={!query.data?.next || query.isFetching}
                  onPress={() => setPage((current) => current + 1)}
                  style={styles.pageButton}
                />
              </View>
            ) : undefined
          }
        />
      )}

      <ModalSheet
        visible={createOpen}
        title="New permission"
        description="Custom permissions are still enforced by backend code; creating metadata does not add an authorization check."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            {formError ? (
              <ThemedText type="small" style={styles.error}>{formError}</ThemedText>
            ) : null}
            <Button
              label={create.isPending ? 'Creating…' : 'Create permission'}
              loading={create.isPending}
              onPress={submitCreate}
            />
          </>
        }
      >
        <TextField
          label="Key *"
          value={key}
          onChangeText={setKey}
          placeholder="module.action"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextField label="Name *" value={name} onChangeText={setName} />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          maxLength={500}
        />
        <ThemedText type="smallBold">Supported scopes</ThemedText>
        <View style={styles.scopeWrap}>
          {SCOPE_TYPES.map((scope) => {
            const checked = scopes.includes(scope.value);
            return (
              <Pressable
                key={scope.value}
                onPress={() => toggleScope(scope.value)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                style={[
                  styles.scopeChip,
                  { backgroundColor: checked ? theme.backgroundSelected : theme.backgroundElement },
                ]}
              >
                <ThemedText type="small" themeColor={checked ? 'text' : 'textSecondary'}>
                  {scope.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </ModalSheet>

      <ModalSheet
        visible={editing !== null}
        title="Edit permission metadata"
        description="The key, module, action and system flag are backend-owned and cannot be changed."
        onClose={() => setEditing(null)}
        footer={
          <>
            {formError ? (
              <ThemedText type="small" style={styles.error}>{formError}</ThemedText>
            ) : null}
            <Button
              label={update.isPending ? 'Saving…' : 'Save metadata'}
              loading={update.isPending}
              onPress={submitEdit}
            />
          </>
        }
      >
        <ThemedText type="small" themeColor="textSecondary">{editing?.key}</ThemedText>
        <TextField label="Name *" value={name} onChangeText={setName} />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          maxLength={500}
        />
      </ModalSheet>
    </View>
  );
}

/** Permission catalogue administration. */
export default function PermissionsScreen() {
  return (
    <RequirePermission permissions={['permissions.view_permissions']}>
      <PermissionsAdmin />
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  toolbar: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.one,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  listContent: {
    flexGrow: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    paddingBottom: Spacing.six,
  },
  row: {
    padding: Spacing.three,
    gap: Spacing.one,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowTitles: {
    flex: 1,
  },
  rowActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  actionButton: {
    flex: 1,
  },
  scopeWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  scopeChip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
  },
  empty: {
    flex: 1,
    minHeight: 280,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  pageButton: {
    minWidth: 104,
  },
  retry: {
    marginTop: Spacing.two,
    minWidth: 160,
  },
  error: {
    color: '#DC2626',
  },
});

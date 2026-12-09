import { router, Stack, type Href } from 'expo-router';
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
  useCreateRole,
  useDeleteRole,
  useRoles,
  useSetRoleActive,
} from '@/features/rbac/hooks';
import type { Role } from '@/features/rbac/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import { formatNumber, humanize } from '@/lib/utils/format';

const PAGE_SIZE = 20;

const STATUS_FILTERS: { value: 'all' | 'active' | 'inactive'; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

function RoleRow({
  role,
  onToggle,
  onDelete,
  pending,
  canManage,
}: {
  role: Role;
  onToggle: () => void;
  onDelete: () => void;
  pending: boolean;
  canManage: boolean;
}) {
  const modules = Array.from(
    new Set(role.permissions.map((grant) => grant.permission.module)),
  );

  return (
    <Card style={styles.row}>
      <Pressable
        onPress={() => router.push(`/admin/roles/${role.id}` as Href)}
        accessibilityRole="button"
        accessibilityLabel={`Open role ${role.name}`}
        style={({ pressed }) => (pressed ? styles.pressed : undefined)}
      >
        <View style={styles.rowHeader}>
          <View style={styles.rowTitles}>
            <ThemedText type="smallBold" numberOfLines={1}>{role.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {role.code} · {role.is_system ? 'System role' : 'Custom role'}
            </ThemedText>
          </View>
          <ActiveBadge active={role.is_active} />
        </View>
        {role.description ? (
          <ThemedText type="small" themeColor="textSecondary">{role.description}</ThemedText>
        ) : null}
        <ThemedText type="small" themeColor="textSecondary">
          {formatNumber(role.permissions.length)} permission
          {role.permissions.length === 1 ? '' : 's'} ·{' '}
          {formatNumber(role.assigned_user_count)} active user
          {role.assigned_user_count === 1 ? '' : 's'}
          {modules.length > 0 ? ` · ${modules.join(', ')}` : ''}
        </ThemedText>
      </Pressable>

      {canManage ? (
        <View style={styles.rowActions}>
          <Button
            label={role.is_active ? 'Deactivate' : 'Activate'}
            variant="secondary"
            disabled={pending || (role.is_system && role.is_active)}
            onPress={onToggle}
            style={styles.actionButton}
          />
          <Button
            label="Delete"
            variant="danger"
            disabled={pending || role.is_system || role.assigned_user_count > 0}
            onPress={onDelete}
            style={styles.actionButton}
          />
        </View>
      ) : null}
      {canManage && role.is_system && role.is_active ? (
        <ThemedText type="small" themeColor="textSecondary">
          System roles cannot be deactivated or deleted.
        </ThemedText>
      ) : null}
      {canManage && role.assigned_user_count > 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          Revoke this role from every user before deleting it.
        </ThemedText>
      ) : null}
    </Card>
  );
}

function RolesAdmin() {
  const { can } = useSession();
  const canManage = can('roles.manage_roles');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering: 'name',
      search: debouncedSearch || undefined,
      is_active: status === 'all' ? undefined : status === 'active',
    }),
    [page, debouncedSearch, status],
  );

  const query = useRoles(params);
  const create = useCreateRole();
  const setActive = useSetRoleActive();
  const remove = useDeleteRole();

  const roles = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const confirmDelete = (role: Role) => {
    Alert.alert(
      'Delete this role?',
      `${role.name} is permanently removed. Deactivate it instead if it should be kept for history.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            remove.mutate(role.id, {
              onSuccess: () => Alert.alert('Role deleted', `${role.name} was removed.`),
              onError: (error) => Alert.alert('Could not delete role', errorSummary(error)),
            }),
        },
      ],
    );
  };

  const submitCreate = () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Role name is required.');
      return;
    }
    create.mutate(
      {
        name: name.trim(),
        description: description.trim() || undefined,
        ...(code.trim() ? { code: code.trim() } : {}),
      },
      {
        onSuccess: (role) => {
          setCreateOpen(false);
          setName('');
          setCode('');
          setDescription('');
          router.push(`/admin/roles/${role.id}` as Href);
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Roles' }} />
      <View style={styles.toolbar}>
        <TextField
          label="Search"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Name, code or description…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ChoiceRow
          label="Status"
          options={STATUS_FILTERS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <View style={styles.toolbarRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {query.data ? `${formatNumber(count)} role${count === 1 ? '' : 's'}` : 'Loading…'}
          </ThemedText>
          {canManage ? (
            <Button label="New role" onPress={() => setCreateOpen(true)} />
          ) : null}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          Roles are the only source of business permissions. Permissions are
          granted per scope; a user&apos;s effective access is the union of their
          active roles, narrowed by restrictions.
        </ThemedText>
      </View>

      {query.isPending ? (
        <LoadingView label="Loading roles…" />
      ) : query.isError ? (
        <StateView title="Could not load roles" description={errorMessage(query.error)}>
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={roles}
          keyExtractor={(role) => role.id}
          renderItem={({ item }) => (
            <RoleRow
              role={item}
              pending={setActive.isPending || remove.isPending}
              canManage={canManage}
              onToggle={() =>
                setActive.mutate(
                  { id: item.id, active: !item.is_active },
                  {
                    onError: (error) =>
                      Alert.alert('Could not change role state', errorSummary(error)),
                  },
                )
              }
              onDelete={() => confirmDelete(item)}
            />
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title="No roles match"
                description="Adjust the search or status filter, or create a custom role."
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
        title="New role"
        description="The role starts with no permissions and no users. Add grants after creating it."
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            {formError ? (
              <ThemedText type="small" style={styles.error}>{formError}</ThemedText>
            ) : null}
            <Button
              label={create.isPending ? 'Creating…' : 'Create role'}
              loading={create.isPending}
              onPress={submitCreate}
            />
          </>
        }
      >
        <TextField label="Name *" value={name} onChangeText={setName} />
        <TextField
          label="Code"
          value={code}
          onChangeText={setCode}
          placeholder="Generated from the name when left blank"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="What is this role for?"
          maxLength={500}
        />
      </ModalSheet>
    </View>
  );
}

/**
 * Dynamic RBAC role catalogue.
 *
 * No fixed role names appear here: the page reads whatever the role API returns
 * and every write is authorized server-side by `roles.manage_roles`.
 */
export default function RolesScreen() {
  return (
    <RequirePermission permissions={['roles.view_roles']}>
      <RolesAdmin />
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
  rowActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  actionButton: {
    flex: 1,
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
  pressed: {
    opacity: 0.85,
  },
});

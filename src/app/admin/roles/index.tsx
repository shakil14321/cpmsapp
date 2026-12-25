import { router, Stack, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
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
import { useCreateRole, useRoles } from '@/features/rbac/hooks';
import type { Role } from '@/features/rbac/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import { formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 20;

const STATUS_FILTERS: { value: 'all' | 'active' | 'inactive'; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

function RoleRow({ role }: { role: Role }) {
  const permissionCount = role.permissions.length;
  const userCount = role.assigned_user_count;

  return (
    <Card
      style={styles.row}
      onPress={() => router.push(`/admin/roles/${role.id}` as Href)}
      accessibilityLabel={`Open role ${role.name}`}
    >
      <View style={styles.rowContent}>
        <View style={styles.rowTitles}>
          <ThemedText type="smallBold" numberOfLines={1}>{role.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {role.code} · {formatNumber(permissionCount)} permission
            {permissionCount === 1 ? '' : 's'} · {formatNumber(userCount)} user
            {userCount === 1 ? '' : 's'}
          </ThemedText>
        </View>
        <ActiveBadge active={role.is_active} />
        <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
      </View>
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
            <Button
              label="New role"
              size="sm"
              onPress={() => setCreateOpen(true)}
            />
          ) : null}
        </View>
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
          renderItem={({ item }) => <RoleRow role={item} />}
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
            count > 0 && totalPages > 1 ? (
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
          placeholder="Optional"
          autoCapitalize="none"
          autoCorrect={false}
        />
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
    gap: Spacing.two,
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
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rowTitles: {
    flex: 1,
    gap: 2,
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

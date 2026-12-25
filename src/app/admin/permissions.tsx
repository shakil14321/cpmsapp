import { Stack } from 'expo-router';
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
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { usePermissions } from '@/features/rbac/hooks';
import type { Permission } from '@/features/rbac/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { errorMessage } from '@/lib/api/errors';
import { SCOPE_TYPES, type ScopeType } from '@/lib/api/types';
import { formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 50;

function scopeLabel(scope: ScopeType): string {
  return SCOPE_TYPES.find((entry) => entry.value === scope)?.label ?? scope;
}

function PermissionRow({ permission }: { permission: Permission }) {
  const scopes =
    permission.supported_scopes.length > 0
      ? permission.supported_scopes.map(scopeLabel).join(', ')
      : 'None';

  return (
    <Card style={styles.row}>
      <View style={styles.rowHeader}>
        <View style={styles.rowTitles}>
          <ThemedText type="smallBold">{permission.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {permission.key}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Scopes: {scopes}
          </ThemedText>
        </View>
        <ActiveBadge active={permission.is_active} />
      </View>
    </Card>
  );
}

function PermissionsAdmin() {
  const [search, setSearch] = useState('');
  const [module, setModule] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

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
  // Unfiltered module list so the filter chips do not change or jump while filtering.
  const moduleQuery = usePermissions({
    page: 1,
    page_size: 200,
    ordering: 'module',
  });

  const permissions = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const modules = useMemo(
    () =>
      Array.from(
        new Set((moduleQuery.data?.results ?? []).map((permission) => permission.module)),
      ).sort(),
    [moduleQuery.data],
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Permissions' }} />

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
          renderItem={({ item }) => <PermissionRow permission={item} />}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListHeaderComponent={
            <View style={styles.header}>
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
              <ThemedText type="small" themeColor="textSecondary">
                {`${formatNumber(count)} permission${count === 1 ? '' : 's'}`}
              </ThemedText>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView title="No permissions match" />
            </View>
          }
          ListFooterComponent={
            totalPages > 1 ? (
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
  header: {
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
});

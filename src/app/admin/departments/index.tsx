import { router, Stack, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ActiveBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ModalSheet } from '@/components/ui/modal-sheet';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import {
  useCreateDepartment,
  useDepartments,
} from '@/features/rbac/hooks';
import type { Department } from '@/features/rbac/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { errorMessage, errorSummary } from '@/lib/api/errors';
import { formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 50;

function DepartmentRow({ department }: { department: Department }) {
  return (
    <Card
      style={styles.row}
      onPress={() => router.push(`/admin/departments/${department.id}` as Href)}
      accessibilityLabel={`Open department ${department.name}`}
    >
      <View style={styles.rowContent}>
        <View style={styles.rowTitles}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {department.name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {department.code}
            {department.is_production ? ' · Production' : ''}
          </ThemedText>
        </View>
        <ActiveBadge active={department.is_active} />
        <ThemedText type="small" themeColor="textSecondary">
          ›
        </ThemedText>
      </View>
    </Card>
  );
}

function DepartmentsAdmin() {
  const { can } = useSession();
  const canManage = can('departments.manage_departments');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [isProduction, setIsProduction] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      search: debouncedSearch || undefined,
    }),
    [page, debouncedSearch],
  );
  const query = useDepartments(params);
  const create = useCreateDepartment();

  const departments = query.data?.results ?? [];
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

  const submit = () => {
    setFormError(null);
    if (!name.trim()) {
      setFormError('Department name is required.');
      return;
    }
    create.mutate(
      {
        name: name.trim(),
        description: description.trim() || undefined,
        is_production: isProduction,
        ...(code.trim() ? { code: code.trim() } : {}),
      },
      {
        onSuccess: () => {
          setCreateOpen(false);
          setName('');
          setCode('');
          setDescription('');
          setIsProduction(false);
          Alert.alert('Department created');
        },
        onError: (error) => setFormError(errorSummary(error)),
      },
    );
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Departments' }} />
      <View style={styles.toolbar}>
        <TextField
          label="Search"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Name or code…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <View style={styles.toolbarRow}>
          <ThemedText type="small" themeColor="textSecondary">
            {query.data ? `${formatNumber(count)} department${count === 1 ? '' : 's'}` : 'Loading…'}
          </ThemedText>
          {canManage ? (
            <Button
              label="New department"
              size="sm"
              onPress={() => setCreateOpen(true)}
            />
          ) : null}
        </View>
      </View>

      {query.isPending ? (
        <LoadingView label="Loading departments…" />
      ) : query.isError ? (
        <StateView title="Could not load departments" description={errorMessage(query.error)}>
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={departments}
          keyExtractor={(department) => department.id}
          renderItem={({ item }) => <DepartmentRow department={item} />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={debouncedSearch ? 'No departments match' : 'No departments yet'}
              />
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

      <ModalSheet
        visible={createOpen}
        title="New department"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            {formError ? (
              <ThemedText type="small" style={styles.error}>{formError}</ThemedText>
            ) : null}
            <Button
              label={create.isPending ? 'Creating…' : 'Create department'}
              loading={create.isPending}
              onPress={submit}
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
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <TextArea
          label="Description"
          value={description}
          onChangeText={setDescription}
          maxLength={500}
        />
        <View style={styles.switchRow}>
          <ThemedText type="small">Production</ThemedText>
          <Switch value={isProduction} onValueChange={setIsProduction} />
        </View>
      </ModalSheet>
    </View>
  );
}

/** Department catalogue administration. */
export default function DepartmentsScreen() {
  return (
    <RequirePermission permissions={['departments.view_departments']}>
      <DepartmentsAdmin />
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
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

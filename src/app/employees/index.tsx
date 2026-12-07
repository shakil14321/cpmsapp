import { router, Stack, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ActiveBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useEmployees } from '@/features/employees/hooks';
import type { Employee } from '@/features/employees/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api/errors';
import { formatNumber, humanize } from '@/lib/utils/format';

const PAGE_SIZE = 20;

const SORTS: { value: string; label: string }[] = [
  { value: 'employee_code', label: 'Code' },
  { value: 'full_name', label: 'Name' },
  { value: '-date_joined', label: 'Newest' },
];

function SortChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Sort by ${label}`}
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

function EmployeeRow({ employee }: { employee: Employee }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${employee.full_name}`}
      onPress={() => router.push(`/employees/${employee.id}` as Href)}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
    >
      <Card style={styles.row}>
        <View style={styles.rowHeader}>
          <View style={styles.rowTitles}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {employee.full_name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {employee.employee_code} · {employee.username}
            </ThemedText>
          </View>
          <ActiveBadge active={employee.is_active} />
        </View>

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

        <ThemedText type="small" themeColor="textSecondary">
          {employee.departments.length > 0
            ? employee.departments.map(humanize).join(' · ')
            : 'No department membership'}
        </ThemedText>
      </Card>
    </Pressable>
  );
}

function EmployeesList() {
  const { can } = useSession();
  const [search, setSearch] = useState('');
  const [ordering, setOrdering] = useState(SORTS[0].value);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering,
      search: debouncedSearch || undefined,
    }),
    [page, ordering, debouncedSearch],
  );

  const query = useEmployees(params);
  const [refreshing, setRefreshing] = useState(false);

  const employees = query.data?.results ?? [];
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

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Employees' }} />

      <View style={styles.toolbar}>
        {can('employees.create_employee') ? (
          <Button
            label="New employee"
            onPress={() => router.push('/employees/new' as Href)}
          />
        ) : null}
        <TextField
          label="Search"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Name, code, username or email…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sorts}
        >
          {SORTS.map((sort) => (
            <SortChip
              key={sort.value}
              label={sort.label}
              active={ordering === sort.value}
              onPress={() => {
                setOrdering(sort.value);
                setPage(1);
              }}
            />
          ))}
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.count}
          >
            {query.data ? `${formatNumber(count)} total` : ''}
          </ThemedText>
        </ScrollView>
      </View>

      {query.isPending ? (
        <LoadingView label="Loading employees…" />
      ) : query.isError ? (
        <StateView
          title="Could not load employees"
          description={errorMessage(query.error)}
        >
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(employee) => employee.id}
          renderItem={({ item }) => <EmployeeRow employee={item} />}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={debouncedSearch ? 'No employees match' : 'No employees yet'}
                description={
                  debouncedSearch
                    ? 'Try a different name, employee code, username or email.'
                    : 'Accounts appear here once they are created or invited.'
                }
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
    </View>
  );
}

/**
 * Employee directory.
 *
 * Reads `GET /employees/`, scoped server-side by the caller's
 * `employees.view_employee` scope. Accounts are deactivated, never deleted, so
 * production history stays intact.
 */
export default function EmployeesScreen() {
  return (
    <RequirePermission permissions={['employees.view_employee']}>
      <EmployeesList />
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
  sorts: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingBottom: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
  },
  count: {
    marginLeft: Spacing.two,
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
  empty: {
    flex: 1,
    minHeight: 240,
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
  pressed: {
    opacity: 0.85,
  },
});

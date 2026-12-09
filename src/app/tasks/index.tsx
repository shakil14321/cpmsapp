import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { OverallStatusBadge } from '@/components/shared/status-badge';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceRow } from '@/components/ui/choice-row';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { useListTasks } from '@/features/orders/hooks';
import type { CreationMode, TaskSummary } from '@/features/orders/types';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { errorMessage } from '@/lib/api/errors';
import { formatDate, formatNumber, humanize } from '@/lib/utils/format';

const PAGE_SIZE = 20;

const MODES: Array<{ value: CreationMode; label: string }> = [
  { value: 'single' as CreationMode, label: 'Single' },
  { value: 'separate' as CreationMode, label: 'Separate' },
  { value: 'combined' as CreationMode, label: 'Combined' },
  { value: 'all' as CreationMode, label: 'All' },
];

function TaskRow({ task }: { task: TaskSummary }) {
  return (
    <Pressable
      onPress={() => router.push(`/tasks/${task.id}` as Href)}
      accessibilityRole="button"
      accessibilityLabel={`Open task ${task.task_number}`}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Card style={styles.row}>
        <View style={styles.rowHeader}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.taskNumber}>
            {task.task_number}
          </ThemedText>
          <OverallStatusBadge status={task.aggregate_status} />
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {humanize(task.creation_mode)} · {formatNumber(task.order_count)} order
          {task.order_count === 1 ? '' : 's'} · {formatNumber(task.total_images)} image
          {task.total_images === 1 ? '' : 's'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatDate(task.created_at)} · {task.created_by?.full_name ?? 'system'}
        </ThemedText>
      </Card>
    </Pressable>
  );
}

function TaskList() {
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<CreationMode | undefined>();
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);

  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering: '-created_at',
      search: debouncedSearch || undefined,
      creation_mode: mode,
    }),
    [page, debouncedSearch, mode],
  );
  const query = useListTasks(params);
  const tasks = query.data?.results ?? [];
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

  const hasFilters = Boolean(search.trim() || mode);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        back
        brand
        title="Tasks"
        subtitle={query.data ? `${formatNumber(count)} task${count === 1 ? '' : 's'}` : 'Loading…'}
        right={
          <Pressable
            onPress={() => void query.refetch()}
            disabled={query.isFetching}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Refresh tasks"
          >
            <ThemedText type="small" style={styles.link}>
              {query.isFetching ? 'Refreshing…' : 'Refresh'}
            </ThemedText>
          </Pressable>
        }
      />

      <View style={styles.toolbar}>
        <TextField
          label="Search"
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder="Task number…"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ChoiceRow
          label="Creation mode"
          options={MODES}
          value={mode}
          onChange={(value) => {
            setMode(value);
            setPage(1);
          }}
        />
        {hasFilters ? (
          <Pressable
            onPress={() => {
              setSearch('');
              setMode(undefined);
              setPage(1);
            }}
            accessibilityRole="button"
          >
            <ThemedText type="small" style={styles.link}>Clear filters</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {query.isPending ? (
        <LoadingView label="Loading tasks…" />
      ) : query.isError ? (
        <StateView title="Could not load tasks" description={errorMessage(query.error)}>
          <Button
            label="Retry"
            variant="secondary"
            onPress={() => void query.refetch()}
            style={styles.retry}
          />
        </StateView>
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(task) => task.id}
          renderItem={({ item }) => <TaskRow task={item} />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={hasFilters ? 'No tasks match these filters' : 'No tasks yet'}
                description={
                  hasFilters
                    ? 'Try a different search term or clear the filters.'
                    : 'Separate and combined order submissions create tasks automatically.'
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
 * Tasks tab — read-only, exactly like the backend (TaskViewSet allows GET only).
 *
 * There is deliberately no create or delete action: the API exposes none, and
 * tasks are created as a side effect of batch/combined order submission.
 */
export default function TasksScreen() {
  return (
    <RequirePermission permissions={['tasks.view_tasks']}>
      <TaskList />
    </RequirePermission>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  link: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  toolbar: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    gap: Spacing.one,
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  taskNumber: {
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
  pressed: {
    opacity: 0.85,
  },
});

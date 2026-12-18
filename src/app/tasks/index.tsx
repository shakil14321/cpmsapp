import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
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
import { formatDate, formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 20;

function TaskRow({ task }: { task: TaskSummary }) {
  const { t } = useTranslation();
  const modeLabel = t(`orders:creationModes.${task.creation_mode}`);
  return (
    <Pressable
      onPress={() => router.push(`/tasks/${task.id}` as Href)}
      accessibilityRole="button"
      accessibilityLabel={t('orders:taskList.mobile.openTaskA11y', {
        number: task.task_number,
      })}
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
          {modeLabel} ·{' '}
          {t('orders:orderCount', {
            count: task.order_count,
            formattedCount: formatNumber(task.order_count),
          })}{' '}
          ·{' '}
          {t('orders:taskDetails.imageCount', {
            count: task.total_images,
            formatted: formatNumber(task.total_images),
          })}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('orders:taskList.mobile.createdLine', {
            date: formatDate(task.created_at),
            name: task.created_by?.full_name ?? t('orders:taskList.mobile.system'),
          })}
        </ThemedText>
      </Card>
    </Pressable>
  );
}

function TaskList() {
  const { t } = useTranslation();
  const modes: Array<{ value: CreationMode; label: string }> = [
    { value: 'single' as CreationMode, label: t('orders:creationModes.single') },
    { value: 'separate' as CreationMode, label: t('orders:creationModes.separate') },
    { value: 'combined' as CreationMode, label: t('orders:creationModes.combined') },
    { value: 'all' as CreationMode, label: t('orders:creationModes.all') },
  ];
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
        title={t('orders:taskList.title')}
        subtitle={
          query.data
            ? t('orders:taskList.mobile.taskCount', {
                count,
                formatted: formatNumber(count),
              })
            : t('common:states.loading')
        }
        right={
          <Pressable
            onPress={() => void query.refetch()}
            disabled={query.isFetching}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('orders:taskList.mobile.refreshA11y')}
          >
            <ThemedText type="small" style={styles.link}>
              {query.isFetching
                ? t('common:actions.refreshing')
                : t('common:actions.refresh')}
            </ThemedText>
          </Pressable>
        }
      />

      <View style={styles.toolbar}>
        <TextField
          label={t('common:actions.search')}
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            setPage(1);
          }}
          placeholder={t('orders:taskList.mobile.searchPlaceholder')}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <ChoiceRow
          label={t('orders:taskList.mobile.creationMode')}
          options={modes}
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
            <ThemedText type="small" style={styles.link}>
              {t('common:actions.clearFilters')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      {query.isPending ? (
        <LoadingView label={t('orders:taskList.mobile.loading')} />
      ) : query.isError ? (
        <StateView
          title={t('orders:taskList.mobile.loadError')}
          description={errorMessage(query.error)}
        >
          <Button
            label={t('common:actions.retry')}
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
                title={
                  hasFilters
                    ? t('orders:taskList.emptyFilteredTitle')
                    : t('orders:taskList.emptyTitle')
                }
                description={
                  hasFilters
                    ? t('orders:taskList.emptyFilteredDescription')
                    : t('orders:taskList.mobile.emptyDescription')
                }
              />
            </View>
          }
          ListFooterComponent={
            count > 0 ? (
              <View style={styles.pagination}>
                <Button
                  label={t('common:actions.previous')}
                  variant="secondary"
                  disabled={page <= 1 || query.isFetching}
                  onPress={() => setPage((current) => Math.max(1, current - 1))}
                  style={styles.pageButton}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  {t('common:states.pageOf', {
                    page: formatNumber(page),
                    total: formatNumber(totalPages),
                  })}
                </ThemedText>
                <Button
                  label={t('common:actions.next')}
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

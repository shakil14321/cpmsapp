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
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Accents, Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { TargetProgress } from '@/features/targets/components/target-progress';
import { useTargets } from '@/features/targets/hooks';
import type { EmployeeTarget } from '@/features/targets/types';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api/errors';
import {
  DEPARTMENTS,
  PERIOD_TYPES,
  type DepartmentCode,
  type PeriodType,
} from '@/lib/api/types';
import { formatDate, formatNumber, humanize } from '@/lib/utils/format';

const PAGE_SIZE = 20;

/** Newest start date first — the backend's own default ordering. */
const DEFAULT_ORDERING = '-start_date';
const SORTS: { value: string; label: string }[] = [
  { value: DEFAULT_ORDERING, label: 'Start ↓' },
  { value: 'start_date', label: 'Start ↑' },
  { value: '-created_at', label: 'Created ↓' },
  { value: 'created_at', label: 'Created ↑' },
];

function FilterChip({
  group,
  label,
  active,
  onPress,
}: {
  /** Row this chip belongs to, so the label reads on its own. */
  group: string;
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
      accessibilityLabel={`${group}: ${label}`}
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

/** One labelled row of mutually exclusive filter chips, `null` meaning "All". */
function ChipRow<T extends string>({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  allLabel: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (next: T | null) => void;
}) {
  return (
    <View style={styles.chipRow}>
      <ThemedText
        type="small"
        themeColor="textSecondary"
        style={styles.chipLabel}
      >
        {label}
      </ThemedText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <FilterChip
          group={label}
          label={allLabel}
          active={value === null}
          onPress={() => onChange(null)}
        />
        {options.map((option) => (
          <FilterChip
            key={option.value}
            group={label}
            label={option.label}
            active={value === option.value}
            onPress={() => onChange(option.value)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function TargetRow({ target }: { target: EmployeeTarget }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open target for ${target.employee.full_name}`}
      onPress={() => router.push(`/targets/${target.id}` as Href)}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
    >
      <Card style={styles.row}>
        <View style={styles.rowTitles}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {target.employee.full_name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {target.employee.employee_code} · {humanize(target.department)} ·{' '}
            {humanize(target.period_type)}
          </ThemedText>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {formatDate(target.start_date)} – {formatDate(target.end_date)}
        </ThemedText>

        <TargetProgress
          achieved={target.achieved_count}
          target={target.target_count}
        />
      </Card>
    </Pressable>
  );
}

function TargetsList() {
  const { can } = useSession();
  const [department, setDepartment] = useState<DepartmentCode | null>(null);
  const [periodType, setPeriodType] = useState<PeriodType | null>(null);
  const [ordering, setOrdering] = useState(DEFAULT_ORDERING);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  const params = useMemo(
    () => ({
      page,
      page_size: PAGE_SIZE,
      ordering,
      department: department ?? undefined,
      period_type: periodType ?? undefined,
    }),
    [page, ordering, department, periodType],
  );

  const query = useTargets(params);

  const targets = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters = department !== null || periodType !== null;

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
      <Stack.Screen
        options={{
          title: 'Targets',
          headerRight: can('targets.manage_targets')
            ? () => (
                <Pressable
                  onPress={() => router.push('/targets/form' as Href)}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel="Create a target"
                >
                  <ThemedText type="small" style={styles.newAction}>
                    New
                  </ThemedText>
                </Pressable>
              )
            : undefined,
        }}
      />

      <View style={styles.toolbar}>
        <ChipRow
          label="Department"
          allLabel="All"
          options={DEPARTMENTS}
          value={department}
          onChange={(next) => {
            setDepartment(next);
            setPage(1);
          }}
        />
        <ChipRow
          label="Period"
          allLabel="All"
          options={PERIOD_TYPES}
          value={periodType}
          onChange={(next) => {
            setPeriodType(next);
            setPage(1);
          }}
        />
        <View style={styles.chipRow}>
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.chipLabel}
          >
            Sort
          </ThemedText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {SORTS.map((sort) => (
              <FilterChip
                key={sort.value}
                group="Sort"
                label={sort.label}
                active={ordering === sort.value}
                onPress={() => {
                  setOrdering(sort.value);
                  setPage(1);
                }}
              />
            ))}
          </ScrollView>
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {query.data ? `${formatNumber(count)} total` : ''}
        </ThemedText>
      </View>

      {query.isPending ? (
        <LoadingView label="Loading targets…" />
      ) : query.isError ? (
        <StateView
          title="Could not load targets"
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
          data={targets}
          keyExtractor={(target) => target.id}
          renderItem={({ item }) => <TargetRow target={item} />}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={hasFilters ? 'No targets match' : 'No targets yet'}
                description={
                  hasFilters
                    ? 'Clear the department or period filter to see all targets.'
                    : 'Targets are created on the web client; they appear here once one exists for an employee.'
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
 * Employee target list.
 *
 * Reads `GET /targets/`, scoped server-side by the caller's
 * `targets.view_targets` scope. Targets are created and edited on the web
 * client (`targets.manage_targets`); this screen is read-only.
 */
export default function TargetsScreen() {
  return (
    <RequirePermission permissions={['targets.view_targets']}>
      <TargetsList />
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
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  chipLabel: {
    width: 84,
  },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.four,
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
  rowTitles: {
    gap: 2,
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
  newAction: {
    color: Accents.blue.color,
  },
  pressed: {
    opacity: 0.85,
  },
});

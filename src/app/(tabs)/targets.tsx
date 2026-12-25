import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { useSession } from '@/features/auth/session';
import { RequirePermission } from '@/components/guards/require-permission';
import { ScreenHeader } from '@/components/layout/screen-header';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dropdown } from '@/components/ui/dropdown';
import { Spacing } from '@/constants/theme';
import { TargetProgress } from '@/features/targets/components/target-progress';
import { useTargetConfigurations, useTargets } from '@/features/targets/hooks';
import type {
  EmployeeTarget,
  TargetConfiguration,
} from '@/features/targets/types';
import {
  describeConfigurationSchedule,
  isUpcomingOrPendingConfiguration,
} from '@/features/targets/utils';
import { useTheme } from '@/hooks/use-theme';
import { enumLabel } from '@/i18n/labels';
import { errorMessage } from '@/lib/api/errors';
import {
  DEPARTMENTS,
  PERIOD_TYPES,
  type DepartmentCode,
  type PeriodType,
} from '@/lib/api/types';
import { formatDate, formatNumber } from '@/lib/utils/format';

const PAGE_SIZE = 20;

/** Newest start date first — the backend's own default ordering. */
const DEFAULT_ORDERING = '-start_date';
const SORTS: { value: string; labelKey: string }[] = [
  { value: DEFAULT_ORDERING, labelKey: 'targets:sorts.startDesc' },
  { value: 'start_date', labelKey: 'targets:sorts.startAsc' },
  { value: '-created_at', labelKey: 'targets:sorts.createdDesc' },
  { value: 'created_at', labelKey: 'targets:sorts.createdAsc' },
];

function initialsOf(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

function TargetRow({ target }: { target: EmployeeTarget }) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('targets:openTargetA11y', { name: target.employee.full_name })}
      onPress={() => router.push(`/targets/${target.id}` as Href)}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
    >
      <Card style={styles.row}>
        <View style={styles.rowHeader}>
          <View
            style={[styles.avatar, { backgroundColor: theme.colors.surfaceAlt }]}
          >
            <ThemedText type="smallBold">
              {initialsOf(target.employee.full_name)}
            </ThemedText>
          </View>
          <View style={styles.rowTitles}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {target.employee.full_name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {target.employee.employee_code} · {enumLabel('department', target.department)} ·{' '}
              {enumLabel('period', target.period_type)}
            </ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            ›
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

function ScheduledCard({
  configurations,
  onOpen,
}: {
  configurations: TargetConfiguration[];
  onOpen?: (configurationId: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={styles.scheduledSection}>
      <ThemedText type="smallBold">{t('targets:scheduled.title')}</ThemedText>
      {configurations.map((configuration) => {
        const schedule = describeConfigurationSchedule(configuration);
        return (
          <Card
            key={configuration.id}
            style={styles.row}
            onPress={onOpen ? () => onOpen(configuration.id) : undefined}
            accessibilityLabel={
              onOpen
                ? t('targets:scheduled.editA11y', { name: configuration.employee.full_name })
                : undefined
            }
          >
            <View style={styles.rowHeader}>
              <View
                style={[styles.avatar, { backgroundColor: theme.colors.surfaceAlt }]}
              >
                <ThemedText type="smallBold">
                  {initialsOf(configuration.employee.full_name)}
                </ThemedText>
              </View>
              <View style={styles.rowTitles}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {configuration.employee.full_name}
                </ThemedText>
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  numberOfLines={1}
                >
                  {enumLabel('department', configuration.department)} · {schedule.currentLine}
                </ThemedText>
              </View>
              {onOpen ? (
                <ThemedText type="small" themeColor="textSecondary">
                  ›
                </ThemedText>
              ) : null}
            </View>
            {schedule.initialStartLine ? (
              <ThemedText type="small" themeColor="textSecondary">
                {schedule.initialStartLine}
              </ThemedText>
            ) : null}
            {schedule.pendingUpdateLine ? (
              <ThemedText type="small" themeColor="textSecondary">
                {schedule.pendingUpdateLine}
              </ThemedText>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

function TargetsList() {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const sidebarWidth = Math.round(windowWidth * 0.82);
  const [slideAnim] = useState(() => new Animated.Value(0));
  const { can } = useSession();
  const canManage = can('targets.manage_targets');
  const [department, setDepartment] = useState<DepartmentCode | null>(null);
  const [periodType, setPeriodType] = useState<PeriodType | null>(null);
  const [ordering, setOrdering] = useState(DEFAULT_ORDERING);
  const [filterDrawerVisible, setFilterDrawerVisible] = useState(false);
  const [draftDepartment, setDraftDepartment] = useState<DepartmentCode | null>(null);
  const [draftPeriodType, setDraftPeriodType] = useState<PeriodType | null>(null);
  const [draftOrdering, setDraftOrdering] = useState(DEFAULT_ORDERING);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!filterDrawerVisible) return;
    slideAnim.setValue(-sidebarWidth);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [filterDrawerVisible, sidebarWidth, slideAnim]);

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
  const configurations = useTargetConfigurations({
    status: 'ACTIVE',
    page_size: 50,
  });

  // A configuration with an unstarted daily/weekly boundary, or with a pending
  // revision, is listed here. The filter uses backend-computed flags, so a
  // newly created configuration (no pending revision yet) is never excluded.
  const scheduled = (configurations.data?.results ?? []).filter(
    isUpcomingOrPendingConfiguration,
  );

  const targets = query.data?.results ?? [];
  const count = query.data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters = department !== null || periodType !== null;

  const openFilters = () => {
    setDraftDepartment(department);
    setDraftPeriodType(periodType);
    setDraftOrdering(ordering);
    setFilterDrawerVisible(true);
  };

  const closeFilters = () => setFilterDrawerVisible(false);

  const applyFilters = () => {
    setDepartment(draftDepartment);
    setPeriodType(draftPeriodType);
    setOrdering(draftOrdering);
    setPage(1);
    setFilterDrawerVisible(false);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([query.refetch(), configurations.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={t('targets:title')}
        right={
          <>
            <Pressable
              onPress={openFilters}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('common:actions.filter')}
              style={[
                styles.filterButton,
                { backgroundColor: theme.colors.surfaceAlt },
              ]}
            >
              <ThemedText type="small" themeColor="text" style={styles.filterLabel}>
                {t('common:actions.filter')}
              </ThemedText>
            </Pressable>
            {canManage ? (
              <Pressable
                onPress={() => router.push('/targets/new' as Href)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('targets:createA11y')}
              >
                <ThemedText type="small" themeColor="text" style={styles.link}>
                  {t('common:actions.new')}
                </ThemedText>
              </Pressable>
            ) : null}
          </>
        }
      />

      {query.data ? (
        <View style={styles.toolbar}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('targets:total', { count: formatNumber(count) })}
          </ThemedText>
        </View>
      ) : null}

      {query.isPending ? (
        <LoadingView label={t('targets:loading')} />
      ) : query.isError ? (
        <StateView
          title={t('targets:errorTitle')}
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
          data={targets}
          keyExtractor={(target) => target.id}
          renderItem={({ item }) => <TargetRow target={item} />}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            scheduled.length > 0 ? (
              <ScheduledCard
                configurations={scheduled}
                onOpen={
                  canManage
                    ? (configurationId) =>
                        router.push(
                          `/targets/edit?configurationId=${configurationId}` as Href,
                        )
                    : undefined
                }
              />
            ) : undefined
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateView
                title={hasFilters ? t('targets:emptyFilteredTitle') : t('targets:emptyScheduledTitle')}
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
                  {t('common:states.pageOf', { page: formatNumber(page), total: formatNumber(totalPages) })}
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

      {/* Slide-in filter sidebar */}
      <Modal
        visible={filterDrawerVisible}
        transparent
        animationType="none"
        onRequestClose={closeFilters}
      >
        <View style={styles.sidebarOverlay}>
          <Animated.View
            style={[
              styles.sidebarPanel,
              {
                width: sidebarWidth,
                backgroundColor: theme.colors.surface,
                paddingTop: insets.top + Spacing.three,
                transform: [{ translateX: slideAnim }],
              },
            ]}
          >
            <View style={styles.sidebarHeader}>
              <ThemedText type="smallBold">
                {t('common:actions.filter')}
              </ThemedText>
              <Pressable
                onPress={closeFilters}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t('common:actions.close')}
              >
                <ThemedText
                  type="small"
                  style={{ color: theme.colors.text }}
                >
                  ✕
                </ThemedText>
              </Pressable>
            </View>

            <ScrollView
              style={styles.sidebarScroll}
              contentContainerStyle={styles.sidebarContent}
              keyboardShouldPersistTaps="handled"
            >
              <Dropdown
                label={t('targets:filters.department')}
                options={[
                  { value: '', label: t('targets:filters.all') },
                  ...DEPARTMENTS.map((option) => ({
                    value: option.value,
                    label: enumLabel('department', option.value, option.label),
                  })),
                ]}
                value={draftDepartment ?? ''}
                placeholder={t('targets:filters.all')}
                onChange={(next) =>
                  setDraftDepartment(next ? (next as DepartmentCode) : null)
                }
              />
              <Dropdown
                label={t('targets:filters.period')}
                options={[
                  { value: '', label: t('targets:filters.all') },
                  ...PERIOD_TYPES.map((option) => ({
                    value: option.value,
                    label: enumLabel('period', option.value, option.label),
                  })),
                ]}
                value={draftPeriodType ?? ''}
                placeholder={t('targets:filters.all')}
                onChange={(next) =>
                  setDraftPeriodType(next ? (next as PeriodType) : null)
                }
              />
              <Dropdown
                label={t('targets:filters.sort')}
                options={SORTS.map((sort) => ({
                  value: sort.value,
                  label: t(sort.labelKey),
                }))}
                value={draftOrdering}
                onChange={(next) => setDraftOrdering(next ?? DEFAULT_ORDERING)}
              />
            </ScrollView>

            <View
              style={[
                styles.sidebarActions,
                { paddingBottom: insets.bottom + Spacing.three },
              ]}
            >
              <Pressable
                onPress={() => {
                  setDraftDepartment(null);
                  setDraftPeriodType(null);
                  setDraftOrdering(DEFAULT_ORDERING);
                }}
                style={styles.sidebarClear}
                accessibilityRole="button"
                accessibilityLabel={t('common:actions.clear')}
              >
                <ThemedText type="small" themeColor="textSecondary">
                  {t('common:actions.clear')}
                </ThemedText>
              </Pressable>
              <Pressable
                onPress={applyFilters}
                style={[
                  styles.sidebarApply,
                  { backgroundColor: theme.colors.primary },
                ]}
                accessibilityRole="button"
                accessibilityLabel={t('common:actions.apply')}
              >
                <ThemedText
                  type="smallBold"
                  style={{ color: theme.colors.onPrimary ?? '#ffffff' }}
                >
                  {t('common:actions.apply')}
                </ThemedText>
              </Pressable>
            </View>
          </Animated.View>
          <Pressable
            style={styles.sidebarBackdrop}
            onPress={closeFilters}
            accessibilityRole="button"
            accessibilityLabel={t('common:actions.close')}
          />
        </View>
      </Modal>
    </View>
  );
}

/**
 * Employee target list.
 *
 * Reads `GET /targets/`, scoped server-side by the caller's
 * `targets.view_targets` scope. Periods are generated by recurring
 * configurations (or preserved legacy rows); this screen is read-only and
 * never creates or edits a target.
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
  },
  filterButton: {
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  filterLabel: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },
  sidebarOverlay: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebarBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sidebarPanel: {
    height: '100%',
    paddingHorizontal: Spacing.three,
    gap: Spacing.two,
  },
  sidebarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.one,
  },
  sidebarScroll: {
    flexGrow: 1,
  },
  sidebarContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  sidebarActions: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  sidebarClear: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  sidebarApply: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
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
    alignItems: 'center',
    gap: Spacing.two,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitles: {
    flex: 1,
    gap: 2,
  },
  scheduledSection: {
    gap: Spacing.two,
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
  link: {
    color: '#3C87F7',
    fontWeight: '600',
  },
});

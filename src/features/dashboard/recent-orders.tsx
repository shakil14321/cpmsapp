import { Pressable, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { OverallStatusBadge } from '@/components/shared/status-badge';
import { Spacing } from '@/constants/theme';
import { useDashboardReport } from '@/features/reports/hooks';
import type { OverallStatus } from '@/lib/api/types';

export function RecentOrders({ canViewOrders }: { canViewOrders: boolean }) {
  const { t } = useTranslation();
  const report = useDashboardReport();

  if (report.isPending) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:recentOrders.loading')}
        </ThemedText>
      </Card>
    );
  }

  if (report.isError || !report.data) {
    return (
      <Card style={styles.card}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:recentOrders.error')}
        </ThemedText>
      </Card>
    );
  }

  const orders = report.data.recent_orders ?? [];

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <ThemedText type="smallBold">{t('dashboard:recentOrders.title')}</ThemedText>
        {canViewOrders ? (
          <Pressable onPress={() => router.push('/orders')} hitSlop={8}>
            <ThemedText type="small" style={styles.linkText}>
              {t('dashboard:recentOrders.viewAll')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
      {orders.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('dashboard:recentOrders.empty')}
        </ThemedText>
      ) : (
        <View style={styles.list}>
          {orders.map((order) => (
            <Pressable
              key={order.id}
              onPress={() => canViewOrders && router.push(`/orders/${order.id}` as never)}
              style={styles.listRow}
            >
              <View style={styles.listRowText}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {order.order_number}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {order.cutting_man?.full_name ?? t('common:labels.unassigned')} ·{' '}
                  {order.operator?.full_name ?? t('common:labels.unassigned')}
                </ThemedText>
              </View>
              <OverallStatusBadge status={order.overall_status as OverallStatus} />
            </Pressable>
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkText: {
    color: '#3C87F7',
    fontWeight: '600',
  },
  list: {
    gap: Spacing.two,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  listRowText: {
    flex: 1,
    gap: 2,
  },
});

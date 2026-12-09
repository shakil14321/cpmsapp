import { View, StyleSheet } from 'react-native';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';


export type KpiVariant =
  | 'total'
  | 'pending'
  | 'completed'
  | 'employees'
  | 'production';

export interface KpiCardProps {
  label: string;
  value: number | string;
  hint?: string;
  variant?: KpiVariant;
  icon?: React.ReactNode;
}

const VARIANT_COLORS: Record<
  KpiVariant,
  { bg: string; fg: string; icon: string }
> = {
  total: { bg: 'rgba(24, 52, 71, 0.06)', fg: '#183447', icon: '#183447' },
  pending: { bg: 'rgba(217, 119, 6, 0.10)', fg: '#92400E', icon: '#D97706' },
  completed: { bg: 'rgba(22, 163, 74, 0.10)', fg: '#166534', icon: '#16A34A' },
  employees: { bg: 'rgba(240, 120, 172, 0.12)', fg: '#A8326A', icon: '#F078AC' },
  production: { bg: 'rgba(217, 233, 35, 0.12)', fg: '#183447', icon: '#183447' },
};

export function KpiCard({
  label,
  value,
  hint,
  variant = 'total',
  icon,
}: KpiCardProps) {
  const v = VARIANT_COLORS[variant];

  return (
    <Card style={[styles.card, { backgroundColor: v.bg }]}>
      <View style={styles.content}>
        {icon ? <View style={styles.iconWrap}>{icon}</View> : null}
        <ThemedText style={[styles.value, { color: v.fg }]}>{value}</ThemedText>
        <ThemedText type="small" style={[styles.label, { color: v.fg }]}>
          {label.toUpperCase()}
        </ThemedText>
        {hint ? (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            numberOfLines={2}
            style={styles.hint}
          >
            {hint}
          </ThemedText>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.three,
    minHeight: 104,
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.half,
  },
  iconWrap: {
    marginBottom: Spacing.half,
  },
  value: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    textAlign: 'center',
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.5,
    textAlign: 'center',
    fontWeight: '600',
  },
  hint: {
    textAlign: 'center',
  },
});

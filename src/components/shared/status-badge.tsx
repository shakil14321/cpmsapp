import { OVERALL_STATUS_META, PRODUCTION_STATUS_META } from '@/constants/status';
import { humanize } from '@/lib/utils/format';
import type { OverallStatus, ProductionStatus } from '@/lib/api/types';
import { StyleSheet, View } from 'react-native';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

function Badge({
  label,
  color,
  tint,
}: {
  label: string;
  color: string;
  tint: string;
}) {
  return (
    <View style={[styles.badge, { backgroundColor: tint }]}>
      <ThemedText type="smallBold" style={{ color }}>
        {label}
      </ThemedText>
    </View>
  );
}

/** Pill for an order's overall status (PENDING / IN_PROGRESS / COMPLETED). */
export function OverallStatusBadge({ status }: { status: OverallStatus }) {
  const meta = OVERALL_STATUS_META[status];
  if (!meta) {
    return <Badge label={humanize(String(status))} color="#60646C" tint="rgba(128,128,128,0.14)" />;
  }
  return <Badge label={meta.label} color={meta.color} tint={meta.tint} />;
}

/** Pill for a department production status (PENDING / COMPLETED). */
export function ProductionStatusBadge({
  status,
}: {
  status: ProductionStatus;
}) {
  const meta = PRODUCTION_STATUS_META[status];
  if (!meta) {
    return <Badge label={humanize(String(status))} color="#60646C" tint="rgba(128,128,128,0.14)" />;
  }
  return <Badge label={meta.label} color={meta.color} tint={meta.tint} />;
}

/** Pill for an account's active / inactive state. */
export function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge label="Active" color="#16A34A" tint="rgba(22, 163, 74, 0.14)" />
  ) : (
    <Badge label="Inactive" color="#60646C" tint="rgba(128, 128, 128, 0.14)" />
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Spacing.two,
    alignSelf: 'flex-start',
  },
});

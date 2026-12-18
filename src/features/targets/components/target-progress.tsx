import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accents, Spacing } from '@/constants/theme';
import { formatNumber, formatPercent } from '@/lib/utils/format';

/**
 * Achievement bar for one target.
 *
 * `achieved` is the completion-credit count the server attributed; the
 * percentage mirrors the backend's own formula (capped at 100) so the two never
 * disagree in meaning. Presentation only — nothing here decides anything.
 */
export function TargetProgress({
  achieved,
  target,
}: {
  achieved: number;
  target: number;
}) {
  const { t } = useTranslation();
  const percent =
    target > 0 ? Math.round((Math.min(achieved, target) / target) * 100) : 0;
  const reached = target > 0 && achieved >= target;

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: target, now: Math.min(achieved, target) }}
      accessibilityLabel={t('targets:progress.a11y', {
        achieved: formatNumber(achieved),
        target: formatNumber(target),
      })}
    >
      <View style={styles.labels}>
        <ThemedText type="smallBold">
          {formatNumber(achieved)} / {formatNumber(target)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatPercent(percent)}
        </ThemedText>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            {
              width: `${percent}%`,
              backgroundColor: reached ? Accents.blue.color : Accents.purple.color,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  labels: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(128,128,128,0.25)',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});

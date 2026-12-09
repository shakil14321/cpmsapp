import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { useTheme } from '@/hooks/use-theme';
import { Space } from '@/theme';

import type { KpiItem, KpiTone } from './kpi-data';

/** Ring geometry: kept small so two columns fit a 320 pt-wide device. */
const RING_SIZE = 72;
const RING_STROKE = 8;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export interface KpiCardProps {
  item: KpiItem;
}

interface RingPalette {
  /** Progress arc / semantic accent. */
  arc: string;
  /** Unfilled track, tinted with the same semantic tone. */
  track: string;
}

function ringPalette(
  theme: ReturnType<typeof useTheme>,
  tone: KpiTone,
): RingPalette {
  const tokens =
    tone === 'amber'
      ? theme.colors.tone.pending
      : tone === 'green'
        ? theme.colors.tone.success
        : tone === 'pink'
          ? theme.colors.tone.pink
          : tone === 'lime'
            ? theme.colors.tone.accent
            : theme.colors.tone.progress;

  return { arc: tokens.fg, track: tokens.border };
}

/** Numeric value sized to stay inside the ring without clipping. */
function valueFontSize(value: string): number {
  if (value.length <= 3) return 20;
  if (value.length <= 5) return 17;
  return 13;
}

/**
 * Donut indicator inspired by the supplied reference: a single circular track
 * with one progress arc. Count-only KPIs draw the track alone so the ring never
 * implies a completion percentage that does not exist.
 */
export function KpiRing({
  progress,
  arc,
  track,
  children,
}: {
  progress?: number;
  arc: string;
  track: string;
  children: ReactNode;
}) {
  const center = RING_SIZE / 2;
  const clamped =
    progress === undefined ? undefined : Math.min(1, Math.max(0, progress));

  return (
    // Decorative: the surrounding card exposes one combined accessible label.
    <View style={styles.ring} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={RING_SIZE} height={RING_SIZE} style={StyleSheet.absoluteFill}>
        <Circle
          cx={center}
          cy={center}
          r={RING_RADIUS}
          stroke={track}
          strokeWidth={RING_STROKE}
          fill="none"
        />
        {clamped !== undefined && clamped > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={RING_RADIUS}
            stroke={arc}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - clamped)}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      <View style={styles.ringCenter}>{children}</View>
    </View>
  );
}

export function KpiCard({ item }: KpiCardProps) {
  const theme = useTheme();
  const palette = ringPalette(theme, item.tone);
  const placeholder = item.state !== 'ready';

  const description = [item.label, item.value, item.caption]
    .filter(Boolean)
    .join('. ');

  return (
    <Card style={styles.card} padding="sm" testID={`kpi-${item.key}`}>
      <View accessible accessibilityLabel={description} style={styles.content}>
        <ThemedText
          type="small"
          numberOfLines={2}
          style={[styles.label, { color: theme.colors.textSecondary }]}
        >
          {item.label.toUpperCase()}
        </ThemedText>

        <KpiRing progress={item.progress} arc={palette.arc} track={palette.track}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[
              styles.value,
              {
                fontSize: valueFontSize(item.value),
                color: placeholder ? theme.colors.textTertiary : theme.colors.text,
              },
            ]}
          >
            {item.value}
          </Text>
        </KpiRing>

        {item.caption ? (
          <ThemedText
            numberOfLines={2}
            style={[styles.caption, { color: theme.colors.textTertiary }]}
          >
            {item.caption}
          </ThemedText>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Space[1],
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
  ring: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    maxWidth: RING_SIZE - RING_STROKE * 2 - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontWeight: '700',
    textAlign: 'center',
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
});

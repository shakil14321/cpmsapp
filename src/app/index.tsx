import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CounterCard } from '@/components/home/counter-card';
import { FeatureCard, type FeatureCardProps } from '@/components/home/feature-card';
import { HomeHeader } from '@/components/home/home-header';
import { Accents, BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FeatureItem = Omit<FeatureCardProps, 'style'>;

const FEATURES: FeatureItem[] = [
  {
    icon: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
    title: 'Lightning fast',
    description: 'Snappy interactions and instant feedback every time you tap.',
    accent: Accents.blue,
  },
  {
    icon: { ios: 'paintbrush.fill', android: 'palette', web: 'palette' },
    title: 'Polished design',
    description: 'Rounded corners, balanced spacing and a clean modern type scale.',
    accent: Accents.purple,
  },
  {
    icon: { ios: 'macbook.and.iphone', android: 'devices', web: 'devices' },
    title: 'Built for both platforms',
    description: 'One codebase that feels native on Android and on iOS.',
    accent: Accents.amber,
  },
];

export default function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [count, setCount] = useState(0);

  // Responsive layout: one column on phones, two on small tablets, three on wide screens.
  const horizontalPadding = width >= 768 ? Spacing.five : Spacing.four;
  const columns = width >= 900 ? 3 : width >= 600 ? 2 : 1;
  const contentWidth = Math.min(width - horizontalPadding * 2, MaxContentWidth);
  const cardWidth = Math.floor((contentWidth - Spacing.three * (columns - 1)) / columns);

  const contentInsets = { ...insets, bottom: insets.bottom + BottomTabInset + Spacing.three };
  const platformContentStyle = Platform.select({
    ios: {
      // `contentInset` below already clears the status bar, this adds visual breathing room.
      paddingTop: Spacing.four,
    },
    android: {
      paddingTop: insets.top + Spacing.three,
      paddingBottom: contentInsets.bottom,
      paddingLeft: insets.left,
      paddingRight: insets.right,
    },
    web: { paddingTop: Spacing.six + Spacing.four, paddingBottom: Spacing.four },
    default: {},
  });

  return (
    <ScrollView
      style={[styles.scrollView, { backgroundColor: theme.background }]}
      contentInset={contentInsets}
      contentContainerStyle={[styles.contentContainer, platformContentStyle, { paddingHorizontal: horizontalPadding }]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.container}>
        <HomeHeader
          greeting="Welcome back 👋"
          message="Explore what this app can do, then tap the Test Button to watch the counter react."
        />

        <View style={styles.grid}>
          {FEATURES.map((feature) => (
            <FeatureCard key={feature.title} {...feature} style={[styles.gridItem, { flexBasis: cardWidth }]} />
          ))}
        </View>

        <CounterCard
          count={count}
          accent={Accents.blue}
          onIncrement={() => setCount((value) => value + 1)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    alignItems: 'center',
    paddingBottom: Spacing.four,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: Spacing.five,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  gridItem: {
    flexGrow: 1,
  },
});

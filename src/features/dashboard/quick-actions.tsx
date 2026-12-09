import { Pressable, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { Card } from '@/components/ui/card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';

interface QuickLink {
  to: string;
  label: string;
  description: string;
  permissions: string[];
  available: boolean;
}

const QUICK_LINKS: QuickLink[] = [
  {
    to: '/production',
    label: 'My work',
    description: 'Orders assigned to you and their production status.',
    permissions: ['production.update_status'],
    available: true,
  },
  {
    to: '/orders',
    label: 'Orders',
    description: 'Browse the orders your role allows you to see.',
    permissions: ['orders.view_order'],
    available: true,
  },
  {
    to: '/targets',
    label: 'Targets',
    description: 'Track targets and the completion credits you have earned.',
    permissions: ['targets.view_targets'],
    available: true,
  },
  {
    to: '/profile',
    label: 'My profile',
    description: 'Review your account details and change your password.',
    permissions: [],
    available: true,
  },
];

export function QuickActions() {
  const { canAny } = useSession();

  const links = QUICK_LINKS.filter(
    (link) => link.permissions.length === 0 || canAny(...link.permissions),
  );

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">Quick actions</ThemedText>
      <View style={styles.grid}>
        {links.map((link) => (
          <Pressable
            key={link.to}
            disabled={!link.available}
            onPress={() => router.push(link.to as never)}
            style={({ pressed }) => [
              styles.gridItem,
              !link.available && styles.linkDisabled,
              pressed && link.available && styles.linkPressed,
            ]}
          >
            <Card style={styles.quickLinkCard}>
              <View style={styles.quickLinkHeader}>
                <ThemedText type="smallBold">{link.label}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {link.available ? '›' : 'Soon'}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                {link.description}
              </ThemedText>
            </Card>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  gridItem: {
    width: '48.5%',
  },
  quickLinkCard: {
    padding: Spacing.three,
    gap: Spacing.two,
    minHeight: 118,
  },
  quickLinkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkDisabled: {
    opacity: 0.5,
  },
  linkPressed: {
    opacity: 0.85,
  },
});

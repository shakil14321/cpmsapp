import { Pressable, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import {
  Hammer,
  ClipboardList,
  Target,
  User,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';

interface QuickLink {
  to: string;
  label: string;
  labelKey: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  color: string;
  permissions: string[];
  available: boolean;
}

const QUICK_LINKS: QuickLink[] = [
  {
    to: '/production',
    label: 'My work',
    labelKey: 'dashboard:quickActions.myWork',
    icon: Hammer,
    color: '#2e7d32',
    permissions: ['production.update_status'],
    available: true,
  },
  {
    to: '/orders',
    label: 'Orders',
    labelKey: 'dashboard:quickActions.orders',
    icon: ClipboardList,
    color: '#8A5A00',
    permissions: ['orders.view_order'],
    available: true,
  },
  {
    to: '/targets',
    label: 'Targets',
    labelKey: 'dashboard:quickActions.targets',
    icon: Target,
    color: '#A8326A',
    permissions: ['targets.view_targets'],
    available: true,
  },
  {
    to: '/profile',
    label: 'My profile',
    labelKey: 'dashboard:quickActions.profile',
    icon: User,
    color: '#00838f',
    permissions: [],
    available: true,
  },
];

export function QuickActions() {
  const { t } = useTranslation();
  const { canAny } = useSession();

  const links = QUICK_LINKS.filter(
    (link) => link.permissions.length === 0 || canAny(...link.permissions),
  );

  return (
    <View style={styles.container}>
      <ThemedText type="smallBold">{t('dashboard:quickActions.title')}</ThemedText>
      <View style={styles.grid}>
        {links.map((link) => {
          const Icon = link.icon;
          const label = t(link.labelKey);
          return (
            <Pressable
              key={link.to}
              disabled={!link.available}
              onPress={() => router.push(link.to as never)}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={({ pressed }) => [
                styles.gridItem,
                !link.available && styles.linkDisabled,
                pressed && link.available && styles.linkPressed,
              ]}
            >
              <View style={styles.quickLinkCard}>
                <View style={styles.iconContainer}>
                  <Icon size={28} color={link.color} strokeWidth={2} />
                </View>
                <View style={styles.quickLinkContent}>
                  <ThemedText type="smallBold" style={styles.cardLabel}>
                    {label}
                  </ThemedText>
                </View>
              </View>
            </Pressable>
          );
        })}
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
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.half,
    gap: 0,
    minHeight: 110,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  quickLinkContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  cardLabel: {
    textAlign: 'center',
    color: '#1a1a1a',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  linkDisabled: {
    opacity: 0.4,
  },
  linkPressed: {
    opacity: 0.7,
  },
});

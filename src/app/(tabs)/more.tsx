import Constants from 'expo-constants';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RequireAuth } from '@/components/guards/require-auth';
import { NavIcon } from '@/components/navigation/icons';
import { Screen } from '@/components/layout/screen';
import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SectionHeader } from '@/components/ui/section-header';
import {
  visibleAccountItems,
  visibleMoreSections,
  type NavItem,
} from '@/constants/navigation';
import { useSession } from '@/features/auth/session';
import { useSignOut } from '@/features/auth/use-sign-out';
import { useTheme } from '@/hooks/use-theme';
import { humanize } from '@/lib/utils/format';
import { Space, Typography } from '@/theme';

/**
 * More — the secondary destinations that do not deserve a tab.
 *
 * The list is generated from the session's effective permissions; entries the
 * account cannot open are absent, and groups that end up empty are not
 * rendered. Every destination here has a real route (enforced by the route
 * integrity test), so a tap can never land on an unmatched route.
 */
export default function MoreScreen() {
  return (
    <RequireAuth>
      <MoreBody />
    </RequireAuth>
  );
}

function MoreBody() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { user, can, isSuperuser } = useSession();
  const confirmSignOut = useSignOut();

  const sections = visibleMoreSections(can);
  const accountItems = visibleAccountItems(can);
  const displayName = user?.full_name || user?.username || t('common:labels.signedIn');
  const initial = displayName.trim().charAt(0).toUpperCase() || '?';
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen title={t('navigation:more.title')} subtitle={t('navigation:more.subtitle')} brand>
      {/* Identity: the profile is one tap away, from the top of the menu. */}
      <Card
        onPress={() => router.push('/profile')}
        accessibilityLabel={t('common:labels.openProfile')}
        style={styles.identity}
      >
        <View
          style={[styles.avatar, { backgroundColor: theme.colors.accent }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={[Typography.h2, { color: theme.colors.onAccent }]}>
            {initial}
          </Text>
        </View>

        <View style={styles.identityText}>
          <ThemedText style={styles.identityName} numberOfLines={1}>
            {displayName}
          </ThemedText>
          <ThemedText
            numberOfLines={1}
            style={[Typography.caption, { color: theme.colors.textSecondary }]}
          >
            {[user?.username, user?.employee_code].filter(Boolean).join(' · ') ||
              t('common:labels.signedIn')}
          </ThemedText>
          <View style={styles.badges}>
            {isSuperuser ? <Badge label={t('common:labels.superuser')} tone="accent" /> : null}
            {(user?.roles ?? []).slice(0, 2).map((role) => (
              <Badge key={role} label={humanize(role)} tone="neutral" />
            ))}
          </View>
        </View>

        <ChevronRight color={theme.colors.textTertiary} size={20} />
      </Card>

      {sections.length === 0 ? (
        <Card variant="alt" style={styles.emptyCard}>
          <ThemedText style={styles.emptyTitle}>
            {t('navigation:more.noToolsTitle')}
          </ThemedText>
          <ThemedText
            style={[Typography.body, { color: theme.colors.textSecondary }]}
          >
            {t('navigation:more.noToolsBody')}
          </ThemedText>
        </Card>
      ) : null}

      {sections.map((section) => (
        <View key={section.id} style={styles.group}>
          <SectionHeader title={t(section.labelKey).toUpperCase()} level="label" />
          <Card padding="none">
            {section.items.map((item, index) => (
              <MenuRow
                key={String(item.to)}
                item={item}
                first={index === 0}
                onPress={() => router.push(item.to)}
              />
            ))}
          </Card>
        </View>
      ))}

      <View style={styles.group}>
        <SectionHeader title={t('navigation:sections.account').toUpperCase()} level="label" />
        <Card padding="none">
          {accountItems.map((item, index) => (
            <MenuRow
              key={String(item.to)}
              item={item}
              first={index === 0}
              onPress={() => router.push(item.to)}
            />
          ))}
        </Card>
      </View>

      <View style={styles.group}>
        <SectionHeader title={t('navigation:sections.session').toUpperCase()} level="label" />
        <Card style={styles.sessionCard}>
          <ThemedText
            style={[Typography.caption, { color: theme.colors.textSecondary }]}
          >
            {t('navigation:more.sessionNote')}
          </ThemedText>
          <Button
            label={t('common:actions.signOut')}
            variant="danger"
            fullWidth
            onPress={confirmSignOut}
          />
        </Card>
      </View>

      <ThemedText
        style={[styles.footer, Typography.caption, { color: theme.colors.textTertiary }]}
      >
        {t('common:labels.appVersion', { version })}
      </ThemedText>
    </Screen>
  );
}

function MenuRow({
  item,
  first,
  onPress,
}: {
  item: NavItem;
  first: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const label = t(item.labelKey);
  const description = item.descriptionKey ? t(item.descriptionKey) : undefined;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={description}
      style={({ pressed }) => [
        styles.row,
        !first && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.colors.border,
        },
        pressed && { backgroundColor: theme.colors.surfaceAlt },
      ]}
    >
      <View
        style={[styles.rowIcon, { backgroundColor: theme.colors.surfaceAlt }]}
      >
        <NavIcon name={item.icon} color={theme.colors.text} size={20} />
      </View>

      <View style={styles.rowText}>
        <ThemedText style={styles.rowLabel}>{label}</ThemedText>
        {description ? (
          <ThemedText
            numberOfLines={1}
            style={[Typography.caption, { color: theme.colors.textSecondary }]}
          >
            {description}
          </ThemedText>
        ) : null}
      </View>

      <ChevronRight color={theme.colors.textTertiary} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[3],
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: Space[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  identityName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Space[1],
    marginTop: Space[1],
  },
  emptyCard: {
    gap: Space[1],
  },
  emptyTitle: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
  },
  group: {
    gap: Space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[3],
    minHeight: 60,
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: Space[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
  rowLabel: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  sessionCard: {
    gap: Space[3],
  },
  footer: {
    textAlign: 'center',
    marginTop: Space[1],
  },
});

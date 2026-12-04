import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  ACCOUNT_ITEMS,
  findNavItemByPath,
  NAV_SECTIONS,
  type NavItem,
} from '@/constants/navigation';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/features/auth/session';
import { useTheme } from '@/hooks/use-theme';
import { humanize } from '@/lib/utils/format';
import { useUiStore } from '@/store/use-ui-store';

/**
 * Slide-over navigation mirroring the web `NAV_SECTIONS`, filtered by the
 * session's effective permissions. Permission checks here are a usability
 * affordance only — the backend re-checks every request.
 *
 * Implemented with a native `Modal` (covers the native tab bar) plus the
 * core `Animated` API, so no extra animation dependency or babel plugin is
 * required.
 */
export function Sidebar() {
  const open = useUiStore((state) => state.sidebarOpen);
  const close = useUiStore((state) => state.closeSidebar);
  const { user, logout, canAny, isSuperuser } = useSession();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const panelWidth = Math.min(320, Math.round(width * 0.85));
  // Lazy state init instead of useRef(...).current: the compiler forbids
  // reading refs during render, and the open effect re-seeds the offset.
  const [translateX] = useState(() => new Animated.Value(-panelWidth));
  const pathname = usePathname();
  const activeItem = findNavItemByPath(pathname);

  // Slide in whenever the drawer opens (content mounts with the Modal).
  useEffect(() => {
    if (open) {
      translateX.setValue(-panelWidth);
      Animated.timing(translateX, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [open, panelWidth, translateX]);

  const navigate = (item: NavItem) => {
    close();
    if (item.to !== pathname) {
      router.push(item.to as never);
    }
  };

  const renderItem = (item: NavItem) => {
    const visible =
      item.permissions.length === 0 || canAny(...item.permissions);
    if (!visible) return null;

    // Longest-match highlight keeps `/orders/123` on the Orders entry.
    const active = activeItem?.to === item.to;
    const disabled = !item.available;

    return (
      <Pressable
        key={item.to}
        disabled={disabled}
        onPress={() => navigate(item)}
        style={[
          styles.row,
          active && { backgroundColor: theme.backgroundSelected },
          disabled && styles.rowDisabled,
        ]}
        accessibilityRole={disabled ? undefined : 'button'}
      >
        <ThemedText
          type={active ? 'smallBold' : 'small'}
          style={disabled ? styles.disabledText : undefined}
        >
          {item.label}
        </ThemedText>
        {disabled ? (
          <ThemedText type="small" style={styles.soonTag}>
            Soon
          </ThemedText>
        ) : active ? (
          <ThemedText type="small" themeColor="textSecondary">
            •
          </ThemedText>
        ) : null}
      </Pressable>
    );
  };

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessibilityLabel="Close menu"
        />
        <Animated.View
          style={[
            styles.panel,
            {
              width: panelWidth,
              paddingTop: insets.top + Spacing.two,
              paddingBottom: insets.bottom + Spacing.two,
              backgroundColor: theme.background,
              transform: [{ translateX }],
            },
          ]}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* Identity card */}
            <View style={[styles.identity, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {user?.full_name || user?.username || 'Signed in'}
              </ThemedText>
              {user?.employee_code ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {user.employee_code}
                </ThemedText>
              ) : null}
              <View style={styles.chipRow}>
                {isSuperuser ? (
                  <View style={[styles.chip, styles.superuserChip]}>
                    <ThemedText type="small" style={styles.superuserText}>
                      Superuser
                    </ThemedText>
                  </View>
                ) : null}
                {(user?.roles ?? []).map((role) => (
                  <View
                    key={role}
                    style={[styles.chip, { backgroundColor: theme.backgroundSelected }]}
                  >
                    <ThemedText type="small" themeColor="textSecondary">
                      {humanize(role)}
                    </ThemedText>
                  </View>
                ))}
              </View>
            </View>

            {/* Permission-filtered sections */}
            {NAV_SECTIONS.map((section) => {
              const items = section.items
                .map(renderItem)
                .filter((node) => node !== null);
              if (items.length === 0) return null;
              return (
                <View key={section.id} style={styles.section}>
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    style={styles.sectionLabel}
                  >
                    {section.label.toUpperCase()}
                  </ThemedText>
                  {items}
                </View>
              );
            })}

            {/* Account */}
            <View style={styles.section}>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={styles.sectionLabel}
              >
                ACCOUNT
              </ThemedText>
              {ACCOUNT_ITEMS.map(renderItem)}
              <Pressable
                onPress={() => {
                  close();
                  void logout();
                }}
                style={styles.row}
                accessibilityRole="button"
              >
                <ThemedText type="smallBold" style={styles.signOutText}>
                  Sign out
                </ThemedText>
              </Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  panel: {
    flexGrow: 0,
    flexShrink: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: 'rgba(128,128,128,0.3)',
  },
  scrollContent: {
    paddingHorizontal: Spacing.two,
    gap: Spacing.two,
  },
  identity: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  chip: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Spacing.one,
  },
  superuserChip: {
    backgroundColor: 'rgba(60, 135, 247, 0.16)',
  },
  superuserText: {
    color: '#3C87F7',
  },
  section: {
    gap: 2,
    marginBottom: Spacing.two,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 0.6,
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: Spacing.two,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.one,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  disabledText: {
    textDecorationLine: 'line-through',
  },
  soonTag: {
    color: '#D97706',
    fontSize: 11,
    fontWeight: '700',
  },
  signOutText: {
    color: '#DC2626',
  },
});

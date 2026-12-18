import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NavIcon } from '@/components/navigation/icons';
import { ThemedText } from '@/components/themed-text';
import { visibleTabs } from '@/constants/navigation';
import { Space } from '@/theme';
import { useSession } from '@/features/auth/session';
import { useTheme } from '@/hooks/use-theme';

/**
 * Branded bottom navigation.
 *
 * Replaces the platform-default bar so the shell can use the Phase 1 tokens:
 * a surface bar on canvas, a lime indicator behind the active icon and navy
 * text for the selected label. Contrast: selected label and icon sit on
 * `surface` (12.95:1 light / 14.74:1 dark); the icon on the lime indicator is
 * navy (9.64:1 in both schemes).
 *
 * Unauthorized destinations are removed from the bar (never disabled) and the
 * route stays guarded by `RequirePermission`, so a deep link still resolves to
 * a "No access" state rather than exposing content.
 */
export function AppTabBar({
  state,
  navigateToTab,
}: BottomTabBarProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { can } = useSession();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  // The bar yields to the keyboard instead of floating above it, so form
  // inputs and their submit buttons are never covered.
  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  const visible = visibleTabs(can);
  const focusedKey = state.routes[state.index]?.key;

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          paddingBottom: Math.max(insets.bottom, Space[2]),
        },
      ]}
    >
      {visible.map((tab) => {
        const route = state.routes.find((candidate) => candidate.name === tab.name);
        if (!route) return null;
        const focused = route.key === focusedKey;
        const label = t(tab.labelKey);

        return (
          <Pressable
            key={tab.name}
            onPress={() => navigateToTab(route.key)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            hitSlop={4}
            style={styles.item}
          >
            <View
              style={[
                styles.iconWrap,
                focused && { backgroundColor: theme.colors.accent },
              ]}
            >
              <NavIcon
                name={tab.icon}
                size={21}
                strokeWidth={focused ? 2.4 : 2}
                color={focused ? theme.colors.onAccent : theme.colors.textSecondary}
              />
            </View>
            <ThemedText
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: focused
                    ? theme.colors.text
                    : theme.colors.textSecondary,
                  fontWeight: focused ? '700' : '500',
                },
              ]}
            >
              {label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Space[2],
    paddingHorizontal: Space[1],
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: Space[1],
    minHeight: 44,
    paddingVertical: Space[1],
  },
  iconWrap: {
    width: 44,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.1,
  },
});

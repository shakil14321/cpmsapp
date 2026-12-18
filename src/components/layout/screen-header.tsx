import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Space, Typography } from '@/theme';
import { useTheme } from '@/hooks/use-theme';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  /** Right-hand slot (e.g. a refresh or create action). */
  right?: ReactNode;
  /**
   * Show a back control. Used by pushed screens whose native header is
   * suppressed (`headerShown: false`) so a stack never shows two headers.
   */
  back?: boolean;
  /** Show the POMS mark — reserved for the first screen of a stack. */
  brand?: boolean;
};

/**
 * The application header for screens that own their title (tab roots and the
 * task stack). One header per screen: screens with a native header must not
 * render this component.
 *
 * It applies the top safe-area inset itself because the JS tab navigator only
 * manages the bottom inset.
 */
export function ScreenHeader({
  title,
  subtitle,
  right,
  back = false,
  brand = false,
}: ScreenHeaderProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top + Space[2],
          backgroundColor: theme.colors.surface,
          borderBottomColor: theme.colors.border,
        },
      ]}
    >
      {back ? (
        <Pressable
          onPress={goBack}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={t('common:actions.goBack')}
          hitSlop={8}
        >
          <ChevronLeft color={theme.colors.text} size={24} strokeWidth={2.2} />
        </Pressable>
      ) : null}

      {brand ? (
        <View
          style={[
            styles.brand,
            {
              // Navy reads as the brand mark on light surfaces; on the dark
              // canvas the lime accent carries it instead (both brand colours).
              backgroundColor:
                theme.scheme === 'dark'
                  ? theme.colors.accent
                  : theme.colors.brand.navy,
            },
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View
            style={[
              styles.brandDot,
              {
                backgroundColor:
                  theme.scheme === 'dark'
                    ? theme.colors.onAccent
                    : theme.colors.brand.lime,
              },
            ]}
          />
        </View>
      ) : null}

      <View style={styles.titles}>
        <ThemedText
          numberOfLines={1}
          accessibilityRole="header"
          style={[Typography.h2, { color: theme.colors.text }]}
        >
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText
            numberOfLines={1}
            style={[Typography.caption, { color: theme.colors.textSecondary }]}
          >
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[2],
    paddingHorizontal: Space[4],
    paddingBottom: Space[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconButton: {
    width: 32,
    height: 32,
    borderRadius: Space[2],
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -Space[1],
  },
  brand: {
    width: 34,
    height: 34,
    borderRadius: Space[2],
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
  },
  titles: {
    flex: 1,
    gap: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[3],
  },
});

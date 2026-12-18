import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useColorScheme } from 'react-native';

import { SessionProvider } from '@/features/auth/session';
import { useTheme } from '@/hooks/use-theme';
import { initI18n } from '@/i18n';
import { normalizeError } from '@/lib/api/errors';

/**
 * Query cache shared by the whole app.
 *
 * Retries are reserved for transport problems (network failures, 5xx):
 * retrying 4xx just delays the error UI the user must act on.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        const apiError = normalizeError(error);
        if (apiError.status >= 400 && apiError.status < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});

/**
 * Root layout.
 *
 * Header policy:
 *  - the signed-in shell is the `(tabs)` group, which renders no native header
 *    (each tab screen owns its `ScreenHeader`);
 *  - pushed screens use the native stack header, styled from the brand tokens;
 *  - auth screens render no native header because each already carries its own
 *    title, so no screen shows two headers.
 *
 * The saved language preference is loaded before the navigator renders, so a
 * returning Bengali user never sees an English flash. A storage failure falls
 * back to English and never blocks the app.
 */
export default function RootLayout() {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const theme = useTheme();
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    let active = true;
    void initI18n().finally(() => {
      if (active) setLanguageReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const navigationTheme = useMemo(() => {
    const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.text,
        background: theme.colors.canvas,
        card: theme.colors.surface,
        text: theme.colors.text,
        border: theme.colors.border,
        notification: theme.colors.brand.pinkText,
      },
    };
  }, [colorScheme, theme]);

  if (!languageReady) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: theme.colors.surface },
              headerTintColor: theme.colors.text,
              headerTitleStyle: {
                fontSize: 17,
                fontWeight: '600',
                color: theme.colors.text,
              },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: theme.colors.canvas },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

            {/* Auth: self-titled screens, no duplicate header. */}
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
            <Stack.Screen name="reset-password" options={{ headerShown: false }} />
            <Stack.Screen name="verify-email" options={{ headerShown: false }} />
            <Stack.Screen name="accept-invitation" options={{ headerShown: false }} />

            {/* Pushed from the Orders and My work tabs. */}
            <Stack.Screen name="orders/[id]" options={{ title: t('navigation:screenTitles.order') }} />
            <Stack.Screen name="orders/new" options={{ title: t('navigation:screenTitles.newOrder') }} />
            <Stack.Screen name="orders/employee" options={{ title: t('navigation:screenTitles.employeeOrders') }} />

            {/* More menu destinations. */}
            <Stack.Screen name="tasks/index" options={{ headerShown: false }} />
            <Stack.Screen name="tasks/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="employees/index" options={{ title: t('navigation:screenTitles.employees') }} />
            <Stack.Screen name="employees/[id]" options={{ title: t('navigation:screenTitles.employee') }} />
            <Stack.Screen name="employees/new" options={{ title: t('navigation:screenTitles.newEmployee') }} />
            <Stack.Screen name="reports" options={{ title: t('navigation:screenTitles.reports') }} />
            <Stack.Screen name="targets/[id]" options={{ title: t('navigation:screenTitles.target') }} />
            <Stack.Screen name="targets/new" options={{ title: t('navigation:screenTitles.newTarget') }} />
            <Stack.Screen name="targets/edit" options={{ title: t('navigation:screenTitles.editTarget') }} />

            {/* Administration. */}
            <Stack.Screen name="admin/roles/index" options={{ title: t('navigation:screenTitles.roles') }} />
            <Stack.Screen name="admin/permissions" options={{ title: t('navigation:screenTitles.permissions') }} />
            <Stack.Screen
              name="admin/departments/index"
              options={{ title: t('navigation:screenTitles.departments') }}
            />
            <Stack.Screen name="admin/users/[id]" options={{ title: t('navigation:screenTitles.userAccess') }} />

            {/* Account. */}
            <Stack.Screen name="profile" options={{ title: t('navigation:screenTitles.profile') }} />
            <Stack.Screen name="change-password" options={{ title: t('navigation:screenTitles.changePassword') }} />
          </Stack>
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

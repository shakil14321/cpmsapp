import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { SessionProvider } from '@/features/auth/session';
import { useTheme } from '@/hooks/use-theme';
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
 */
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const theme = useTheme();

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
            <Stack.Screen name="orders/[id]" options={{ title: 'Order' }} />
            <Stack.Screen name="orders/new" options={{ title: 'New order' }} />
            <Stack.Screen name="orders/employee" options={{ title: 'Employee orders' }} />

            {/* More menu destinations. */}
            <Stack.Screen name="tasks/index" options={{ headerShown: false }} />
            <Stack.Screen name="tasks/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="employees/index" options={{ title: 'Employees' }} />
            <Stack.Screen name="employees/[id]" options={{ title: 'Employee' }} />
            <Stack.Screen name="employees/new" options={{ title: 'New employee' }} />
            <Stack.Screen name="reports" options={{ title: 'Reports' }} />
            <Stack.Screen name="targets/[id]" options={{ title: 'Target' }} />
            <Stack.Screen name="targets/new" options={{ title: 'New target' }} />
            <Stack.Screen name="targets/edit" options={{ title: 'Edit target' }} />

            {/* Administration. */}
            <Stack.Screen name="admin/roles/index" options={{ title: 'Roles' }} />
            <Stack.Screen name="admin/permissions" options={{ title: 'Permissions' }} />
            <Stack.Screen
              name="admin/departments/index"
              options={{ title: 'Departments' }}
            />
            <Stack.Screen name="admin/users/[id]" options={{ title: 'User access' }} />

            {/* Account. */}
            <Stack.Screen name="profile" options={{ title: 'Profile' }} />
            <Stack.Screen name="change-password" options={{ title: 'Change password' }} />
          </Stack>
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

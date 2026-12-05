import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { SessionProvider } from '@/features/auth/session';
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
 * Auth screens live on the root stack; the signed-in shell is the (tabs)
 * group, with profile / change-password pushed on top of it.
 */
export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="login" options={{ title: 'Sign in' }} />
            <Stack.Screen
              name="forgot-password"
              options={{ title: 'Forgot password' }}
            />
            <Stack.Screen
              name="reset-password"
              options={{ title: 'Reset password' }}
            />
            <Stack.Screen
              name="verify-email"
              options={{ title: 'Verify email' }}
            />
            <Stack.Screen
              name="accept-invitation"
              options={{ title: 'Accept invitation' }}
            />
            {/* Pushed from the Orders and My work tabs. */}
            <Stack.Screen name="orders/[id]" options={{ title: 'Order' }} />
            <Stack.Screen name="orders/new" options={{ title: 'New order' }} />
            <Stack.Screen name="employees/index" options={{ title: 'Employees' }} />
            <Stack.Screen name="employees/[id]" options={{ title: 'Employee' }} />
            {/* Pushed from the Reports tab. */}
            <Stack.Screen name="targets/index" options={{ title: 'Targets' }} />
            <Stack.Screen name="targets/[id]" options={{ title: 'Target' }} />
            <Stack.Screen name="targets/form" options={{ title: 'Target' }} />
            <Stack.Screen
              name="admin/users/[id]"
              options={{ title: 'User access' }}
            />
            <Stack.Screen name="profile" options={{ title: 'Profile' }} />
            <Stack.Screen
              name="change-password"
              options={{ title: 'Change password' }}
            />
          </Stack>
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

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
 * Phase 1: theme + query cache + session + auth stack.
 * Phase 2 replaces the index screen with the (tabs) group and adds the
 * sidebar drawer.
 */
export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <Stack>
            <Stack.Screen name="index" options={{ title: 'POMS Mobile' }} />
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
          </Stack>
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

/**
 * Root layout.
 *
 * Phase 0: theme + stack only. Phase 1 wraps this with QueryClientProvider and
 * SessionProvider; Phase 2 adds the (tabs) group and the sidebar drawer.
 */
export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ title: 'POMS Mobile' }} />
      </Stack>
    </ThemeProvider>
  );
}

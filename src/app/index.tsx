import { Redirect } from 'expo-router';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth/session';

/**
 * Landing screen: resolves the session and either signs the user in or shows
 * the signed-in placeholder.
 *
 * Phase 2 replaces this with a redirect to `/(tabs)` (the dashboard).
 */
export default function IndexScreen() {
  const { status, user, logout } = useSession();

  if (status === 'loading') {
    return <LoadingView label="Restoring session…" />;
  }
  if (status === 'anonymous') {
    return <Redirect href="/login" />;
  }

  const displayName = user?.full_name || user?.username || 'there';

  return (
    <StateView
      title={`Welcome, ${displayName}`}
      description="Signed in successfully. The dashboard, tab bar and sidebar arrive with Phase 2."
    >
      <Button
        label="Sign out"
        variant="secondary"
        onPress={() => void logout()}
        style={{ marginTop: 16, minWidth: 200 }}
      />
    </StateView>
  );
}

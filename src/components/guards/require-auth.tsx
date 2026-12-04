import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { LoadingView } from '@/components/feedback/screen-states';
import { useSession } from '@/features/auth/session';

/**
 * Gate for routes that require a signed-in user.
 * Renders a spinner while the session hydrates, redirects anonymous users to
 * the login screen, otherwise renders `children`.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();

  if (status === 'loading') {
    return <LoadingView label="Restoring session…" />;
  }
  if (status === 'anonymous') {
    return <Redirect href="/login" />;
  }
  return <>{children}</>;
}

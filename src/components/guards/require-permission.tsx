import { Link, Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { StateView } from '@/components/feedback/screen-states';
import { useSession } from '@/features/auth/session';

/**
 * Gate for routes that require at least one of `permissions`.
 *
 * Hiding UI is a usability affordance only — the backend re-checks every
 * request and answers 403 regardless of what the client renders.
 */
export function RequirePermission({
  permissions,
  children,
}: {
  permissions: string[];
  children: ReactNode;
}) {
  const { status, canAny } = useSession();

  if (status === 'loading') {
    return <StateView title="Checking access…" />;
  }
  if (status === 'anonymous') {
    return <Redirect href="/login" />;
  }
  if (!canAny(...permissions)) {
    return (
      <StateView
        title="No access"
        description="Your account does not have permission to view this screen. If you believe this is a mistake, contact an administrator."
      >
        <Link href="/" style={{ marginTop: 16 }}>
          Back to dashboard
        </Link>
      </StateView>
    );
  }
  return <>{children}</>;
}

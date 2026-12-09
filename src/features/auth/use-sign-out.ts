import { useCallback } from 'react';
import { Alert } from 'react-native';

import { useSession } from '@/features/auth/session';

/**
 * The single sign-out interaction.
 *
 * Every entry point (More menu, Profile) asks for confirmation before dropping
 * the local session, so the app cannot sign an employee out by a single
 * mistimed tap. Session expiry never calls this: an expired session was not a
 * choice, so it is explained on the sign-in screen instead.
 */
export function useSignOut() {
  const { logout } = useSession();

  return useCallback(() => {
    Alert.alert(
      'Sign out?',
      'You will need to sign in again to use POMS on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          style: 'destructive',
          onPress: () => void logout(),
        },
      ],
    );
  }, [logout]);
}

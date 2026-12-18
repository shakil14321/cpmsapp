import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  const { logout } = useSession();

  return useCallback(() => {
    Alert.alert(
      t('navigation:more.signOutTitle'),
      t('navigation:more.signOutMessage'),
      [
        { text: t('common:actions.cancel'), style: 'cancel' },
        {
          text: t('common:actions.signOut'),
          style: 'destructive',
          onPress: () => void logout(),
        },
      ],
    );
  }, [logout, t]);
}

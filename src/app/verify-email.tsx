import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { LoadingView, StateView } from '@/components/feedback/screen-states';
import { authApi } from '@/features/auth/api';
import { normalizeError } from '@/lib/api/errors';
import { Spacing } from '@/constants/theme';

type VerifyState = 'pending' | 'verified' | 'error';

function readTokenParam(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value : '';
}

/**
 * Confirms an email address from the single-use token in the verification
 * link. The link itself points at the web frontend; this screen is reached
 * when the app is configured with the `poms` scheme, or when the token is
 * opened manually in the app.
 */
export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ token?: string }>();
  const token = readTokenParam(params.token);
  const [state, setState] = useState<VerifyState>('pending');
  const [message, setMessage] = useState('');
  const startedRef = useRef(false);

  useEffect(() => {
    if (!token || startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;
    authApi
      .verifyEmail(token)
      .then((response) => {
        if (!cancelled) {
          setState('verified');
          setMessage(response.detail);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setState('error');
          setMessage(normalizeError(error).detail);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  // Missing token is a render-time condition, not an effect.
  if (!token) {
    return (
      <StateView
        title={t('authentication:verify.failedTitle')}
        description={t('authentication:verify.missingTokenMobile')}
      >
        <Link href="/login" style={styles.link}>
          {t('common:actions.backToSignIn')}
        </Link>
      </StateView>
    );
  }

  if (state === 'pending') {
    return <LoadingView label={t('authentication:verify.pendingMobile')} />;
  }

  if (state === 'verified') {
    return (
      <StateView
        title={t('authentication:verify.verifiedMobileTitle')}
        description={message || t('authentication:verify.verifiedDescription')}
      >
        <Link href="/login" style={styles.link}>
          {t('common:actions.goToSignIn')}
        </Link>
      </StateView>
    );
  }

  return (
    <StateView
      title={t('authentication:verify.failedTitle')}
      description={message || t('authentication:verify.invalid')}
    >
      <Link href="/login" style={styles.link}>
        {t('common:actions.backToSignIn')}
      </Link>
    </StateView>
  );
}

const styles = StyleSheet.create({
  link: {
    marginTop: Spacing.two,
    fontSize: 14,
    lineHeight: 20,
    color: '#3C87F7',
  },
});

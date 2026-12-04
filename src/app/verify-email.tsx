import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
        title="Verification failed"
        description="Missing verification token. Open the link from your email."
      >
        <Link href="/login" style={styles.link}>
          Back to sign in
        </Link>
      </StateView>
    );
  }

  if (state === 'pending') {
    return <LoadingView label="Verifying your email…" />;
  }

  if (state === 'verified') {
    return (
      <StateView
        title="Email verified"
        description={message || 'Your email address has been verified.'}
      >
        <Link href="/login" style={styles.link}>
          Go to sign in
        </Link>
      </StateView>
    );
  }

  return (
    <StateView
      title="Verification failed"
      description={message || 'The verification link is invalid or expired.'}
    >
      <Link href="/login" style={styles.link}>
        Back to sign in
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

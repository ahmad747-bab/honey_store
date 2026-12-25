import { useEffect } from 'react';
import { router, useIsFocused } from 'expo-router';
import { useGetCurrentUser } from '@workspace/api-client-react';
import { useAuth } from '@/providers/AuthProvider';

/** Sign-in, sign-up and "browse as guest" are for guests: someone with an open account goes back to the shop. */
export function useSignedInGoesHome(enabled = true) {
  const { accessToken, isSessionReady } = useAuth();
  const focused = useIsFocused();
  const signedIn = useGetCurrentUser({
    query: { enabled: enabled && isSessionReady && Boolean(accessToken), retry: false },
  }).isSuccess;

  useEffect(() => {
    if (enabled && focused && accessToken && signedIn) router.replace('/home');
  }, [enabled, focused, accessToken, signedIn]);
}

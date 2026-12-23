import { router } from 'expo-router';
import { useEffect } from 'react';
import { enablePush, onPushOpened, pushState } from '@/lib/push';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

/** Opens the screen a notification points to, and keeps this phone tied to whoever is signed in. */
export function PushListener() {
  const { accessToken } = useAuth();
  const { locale } = useAppPreferences();

  useEffect(() => onPushOpened((path) => router.push(path as never)), []);

  useEffect(() => {
    if (!accessToken) return;
    // Already allowed on this phone: only the account or the language may have changed.
    void pushState()
      .then((state) => (state === 'on' ? enablePush(locale) : undefined))
      .catch(() => undefined);
  }, [accessToken, locale]);

  return null;
}

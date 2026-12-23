import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { HoneyFlowSplash } from '@/components/HoneyFlowSplash';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

const WELCOMED_KEY = 'honeyflow.welcomed';
const SPLASH_MS = 1600;

export default function SplashScreen() {
  const { locale } = useAppPreferences();
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  const openHome = __DEV__ && screen !== 'splash';

  useEffect(() => {
    if (openHome) return;
    // The introduction is shown once; after that the app opens on the shop.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let mounted = true;
    void AsyncStorage.getItem(WELCOMED_KEY)
      .catch(() => null)
      .then((welcomed) => {
        if (!mounted) return;
        timer = setTimeout(() => {
          void AsyncStorage.setItem(WELCOMED_KEY, '1').catch(() => undefined);
          router.replace({ pathname: welcomed ? '/home' : '/onboarding', params: { lang: locale } });
        }, SPLASH_MS);
      });
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [locale, openHome]);

  if (openHome) {
    return <Redirect href={{ pathname: '/home', params: { lang: locale } }} />;
  }

  return <HoneyFlowSplash locale={locale} />;
}

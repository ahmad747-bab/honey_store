import { Redirect, useLocalSearchParams } from 'expo-router';
import { HoneyFlowSplash } from '@/components/HoneyFlowSplash';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

export default function SplashScreen() {
  const { locale } = useAppPreferences();
  const { lang, screen } = useLocalSearchParams<{
    lang?: string;
    screen?: string;
  }>();

  if (__DEV__ && screen !== 'splash') {
    return (
      <Redirect
        href={{
          pathname: '/home',
          params: { lang: locale },
        }}
      />
    );
  }

  return <HoneyFlowSplash locale={locale} />;
}

import { Redirect, useLocalSearchParams } from 'expo-router';
import { HoneyFlowSplash } from '@/components/HoneyFlowSplash';

export default function SplashScreen() {
  const { lang, screen } = useLocalSearchParams<{
    lang?: string;
    screen?: string;
  }>();

  if (__DEV__ && screen !== 'splash') {
    return (
      <Redirect
        href={{
          pathname: '/otp-verification',
          params: {
            lang: lang === 'en' ? 'en' : 'ar',
            contactType: 'phone',
          },
        }}
      />
    );
  }

  return <HoneyFlowSplash locale="ar" />;
}

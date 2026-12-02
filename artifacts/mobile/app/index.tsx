import { Redirect, useLocalSearchParams } from 'expo-router';
import { HoneyFlowSplash } from '@/components/HoneyFlowSplash';

export default function SplashScreen() {
  const { screen } = useLocalSearchParams<{ screen?: string }>();

  if (__DEV__ && screen !== 'splash') {
    return <Redirect href="/onboarding" />;
  }

  return <HoneyFlowSplash locale="ar" />;
}

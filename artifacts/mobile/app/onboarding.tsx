import { useLocalSearchParams } from 'expo-router';
import { HoneyFlowOnboarding } from '@/components/HoneyFlowOnboarding';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

export default function OnboardingScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const { locale } = useAppPreferences();

  return <HoneyFlowOnboarding locale={locale} />;
}

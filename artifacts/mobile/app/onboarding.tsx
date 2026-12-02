import { useLocalSearchParams } from 'expo-router';
import { HoneyFlowOnboarding } from '@/components/HoneyFlowOnboarding';

export default function OnboardingScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const locale = lang === 'en' ? 'en' : 'ar';

  return <HoneyFlowOnboarding locale={locale} />;
}

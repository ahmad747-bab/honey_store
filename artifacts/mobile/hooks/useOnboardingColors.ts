import { useColorScheme } from 'react-native';
import { useColors } from '@/hooks/useColors';

const darkOnboardingColors = {
  background: '#211912',
  foreground: '#F8EBD7',
  card: '#30251B',
  cardForeground: '#F8EBD7',
  primary: '#DDAE58',
  primaryForeground: '#211912',
  secondary: '#3A2D20',
  secondaryForeground: '#F8EBD7',
  muted: '#34281D',
  mutedForeground: '#C8B79F',
  accent: '#5D4527',
  accentForeground: '#F8EBD7',
  success: '#254A35',
  successForeground: '#C5F7D2',
  border: '#59452F',
  input: '#59452F',
};

export function useOnboardingColors() {
  const scheme = useColorScheme();
  const lightColors = useColors();

  if (scheme !== 'dark') {
    return lightColors;
  }

  return {
    ...lightColors,
    ...darkOnboardingColors,
  };
}

import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HoneyFlowMark } from '@/components/HoneyFlowMark';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

export default function WelcomeScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const isArabic = lang !== 'en';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: topInset,
          paddingBottom: bottomInset,
        },
      ]}
    >
      <StatusBar hidden />
      <View style={styles.content}>
        <HoneyFlowMark size={112} />
        <Text style={[styles.brand, { color: colors.foreground }]}>
          HoneyFlow
        </Text>
        <Text
          style={[
            styles.title,
            {
              color: colors.foreground,
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {isArabic ? 'مرحبًا بك في رحلتك الطبيعية' : 'Welcome to your natural journey'}
        </Text>
        <Text
          style={[
            styles.description,
            {
              color: colors.mutedForeground,
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {isArabic
            ? 'عسل طبيعي موثوق، مختار بعناية من EsraaHoney.'
            : 'Trusted natural honey, carefully selected by EsraaHoney.'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  content: {
    alignItems: 'center',
    gap: 18,
  },
  brand: {
    fontFamily: 'Inter_700Bold',
    fontSize: 32,
    letterSpacing: -0.8,
    marginTop: 8,
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 22,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  description: {
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
});

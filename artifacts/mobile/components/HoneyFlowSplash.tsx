import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { HoneyFlowMark } from '@/components/HoneyFlowMark';

const copy = {
  ar: {
    badge: 'مناحل طبيعية موثّقة 100%',
    tagline: 'هاني فلو • نقاء العسل الأصلي',
    description:
      'منصتك الموثوقة لأجود أنواع العسل الطبيعي للأفراد\nوالتجار والصيدليات',
  },
  en: {
    badge: '100% VERIFIED NATURAL APIARIES',
    tagline: 'HoneyFlow • Pure, Original Honey',
    description:
      'Your trusted source for premium natural honey\nfor individuals, retailers, and pharmacies',
  },
} as const;

export type HoneyFlowLocale = keyof typeof copy;

function HoneyGlowBackground() {
  const colors = useColors();

  return (
    <Svg
      pointerEvents="none"
      preserveAspectRatio="none"
      style={StyleSheet.absoluteFill}
      viewBox="0 0 400 850"
    >
      <Defs>
        <LinearGradient id="base" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={colors.background} />
          <Stop offset="60%" stopColor="#FFF9F0" />
          <Stop offset="100%" stopColor="#FCF4E7" />
        </LinearGradient>
        <RadialGradient id="warmGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0%" stopColor={colors.accent} stopOpacity="0.22" />
          <Stop offset="100%" stopColor={colors.accent} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="400" height="850" fill="url(#base)" />
      <Ellipse
        cx="5"
        cy="730"
        rx="175"
        ry="122"
        fill="url(#warmGlow)"
      />
      <Ellipse
        cx="395"
        cy="770"
        rx="180"
        ry="138"
        fill="url(#warmGlow)"
      />
      <Ellipse
        cx="205"
        cy="850"
        rx="230"
        ry="92"
        fill="url(#warmGlow)"
        opacity="0.55"
      />
    </Svg>
  );
}

export function HoneyFlowSplash({
  locale = 'ar',
}: {
  locale?: HoneyFlowLocale;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isArabic = locale === 'ar';
  const content = copy[locale];
  const markSize = Math.min(width * 0.316, 168);
  const markTop = height * 0.49;
  const compact = height < 760;
  const copyTop = Math.max(
    height * (compact ? 0.7 : 0.745),
    markTop + markSize + height * 0.06,
  );
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const badgeTop = Math.max(height * 0.09, topInset + 10);
  const direction = isArabic ? 'rtl' : 'ltr';
  const titleSize = Math.min(Math.max(width * 0.075, 29), 40);
  const taglineSize = Math.min(Math.max(width * 0.043, 17), 23);
  const bodySize = Math.min(Math.max(width * 0.033, 14), 17);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar hidden />
      <HoneyGlowBackground />

      <View
        style={[
          styles.badge,
          {
            top: badgeTop,
            backgroundColor: colors.secondary,
            borderColor: colors.border,
          },
        ]}
      >
        <Text
          allowFontScaling={false}
          style={[
            styles.badgeText,
            {
              color: colors.foreground,
              fontSize: Math.min(Math.max(width * 0.034, 14), 18),
              writingDirection: direction,
            },
          ]}
        >
          {content.badge}
        </Text>
      </View>

      <View style={[styles.markPosition, { top: markTop }]}>
        <HoneyFlowMark size={markSize} />
      </View>

      <View
        style={[
          styles.copyBlock,
          {
            top: copyTop,
            paddingHorizontal: width * 0.055,
          },
        ]}
      >
        <Text
          allowFontScaling={false}
          style={[
            styles.title,
            {
              color: colors.foreground,
              fontSize: titleSize,
              lineHeight: titleSize * 1.18,
              writingDirection: direction,
            },
          ]}
        >
          HoneyFlow
        </Text>
        <Text
          allowFontScaling={false}
          style={[
            styles.tagline,
            {
              color: colors.foreground,
              fontSize: taglineSize,
              lineHeight: taglineSize * 1.45,
              writingDirection: direction,
            },
          ]}
        >
          {content.tagline}
        </Text>
        <Text
          allowFontScaling={false}
          style={[
            styles.description,
            {
              color: colors.mutedForeground,
              fontSize: bodySize,
              lineHeight: bodySize * 1.85,
              writingDirection: direction,
            },
          ]}
        >
          {content.description}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    alignSelf: 'center',
    minHeight: 42,
    maxWidth: '82%',
    paddingHorizontal: 20,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
  },
  badgeText: {
    textAlign: 'center',
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.15,
  },
  markPosition: {
    position: 'absolute',
    alignSelf: 'center',
  },
  copyBlock: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  title: {
    textAlign: 'center',
    fontFamily: 'Inter_700Bold',
    letterSpacing: -1.1,
    marginBottom: 13,
  },
  tagline: {
    textAlign: 'center',
    fontFamily: 'Inter_500Medium',
    marginBottom: 10,
  },
  description: {
    textAlign: 'center',
    fontFamily: 'Inter_400Regular',
    maxWidth: 520,
  },
});

import { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

type Locale = 'ar' | 'en';
type FeatureIcon =
  | 'storefront-outline'
  | 'truck-delivery-outline'
  | 'bee-flower';

const slideImages = [
  require('../assets/images/onboarding-1.jpg'),
  require('../assets/images/onboarding-2.jpg'),
  require('../assets/images/onboarding-3.jpg'),
];

const slides = {
  ar: [
    {
      title: 'عسل طبيعي\nمن مناحلنا إليك',
      description:
        '17 نوعاً من العسل، من السدر والجبلي\nإلى الزعتر والحمضيات، من مراعي متنوعة\nنختارها بعناية.',
    },
    {
      title: 'خيارات طبيعية\nتناسبك',
      description:
        'اختر الحجم الذي يناسبك من كل نوع،\nوتعرّف على منتجات الخلية: غذاء الملكات\nوالعكبر وخبز النحل وغيرها.',
    },
    {
      title: 'اطلب بسهولة\nوتابع طلبك',
      description:
        'توصيل إلى المحافظات، وتتبّع لكل مرحلة\nمن تأكيد الطلب حتى باب بيتك،\nوأسعار خاصة للتجار والصيدليات.',
    },
  ],
  en: [
    {
      title: 'Natural honey,\nfrom our hives to you',
      description:
        '17 kinds of honey, from Sidr and Mountain\nto Thyme and Citrus, gathered from\ncarefully chosen pastures.',
    },
    {
      title: 'Natural choices\nthat suit you',
      description:
        'Pick the size that suits you, and discover\nhive products: royal jelly, propolis,\nbee bread and more.',
    },
    {
      title: 'Order easily,\ntrack every step',
      description:
        'Delivery across the governorates, tracking from\nconfirmation to your door, and special\nprices for shops and pharmacies.',
    },
  ],
} as const;

const featureIcons: FeatureIcon[] = [
  'storefront-outline',
  'truck-delivery-outline',
  'bee-flower',
];

const featureLabels: Record<Locale, string[]> = {
  ar: ['أفراد وتجار', 'توصيل وتتبّع', 'عسل طبيعي'],
  en: ['People & shops', 'Tracked delivery', 'Natural honey'],
};

function FeatureCard({
  icon,
  label,
  color,
  borderColor,
  surfaceColor,
}: {
  icon: FeatureIcon;
  label: string;
  color: string;
  borderColor: string;
  surfaceColor: string;
}) {
  return (
    <View
      style={[
        styles.featureCard,
        { backgroundColor: surfaceColor, borderColor },
      ]}
    >
      <MaterialCommunityIcons name={icon} size={21} color={color} />
      <Text
        numberOfLines={1}
        style={[styles.featureLabel, { color }]}
      >
        {label}
      </Text>
    </View>
  );
}

export function HoneyFlowOnboarding({ locale = 'ar' }: { locale?: Locale }) {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [pageIndex, setPageIndex] = useState(0);
  const isArabic = locale === 'ar';
  const page = slides[locale][pageIndex];
  const direction = isArabic ? 'rtl' : 'ltr';
  const headerTop = Platform.OS === 'web' ? 67 : insets.top + 8;
  const compact = height < 760;
  const imageWidth = Math.min(width * (compact ? 0.74 : 0.78), 420);
  const imageHeight = imageWidth * (259 / 350);
  const imageTop = headerTop + 32 + height * (compact ? 0.025 : 0.044);
  const titleTop =
    imageTop + imageHeight + height * (compact ? 0.015 : 0.027);
  const titleSize = Math.min(Math.max(width * 0.056, 22), 27);
  const titleLineHeight = titleSize * 1.18;
  const descriptionTop = titleTop + titleLineHeight * 2 + (compact ? 6 : 11);
  const descriptionSize = Math.min(Math.max(width * 0.034, 13), 15);
  const descriptionLineHeight = descriptionSize * 1.55;
  const featureTop =
    descriptionTop +
    descriptionLineHeight * 3 +
    height * (compact ? 0.01 : 0.027);
  const buttonBottom =
    Math.max(insets.bottom, Platform.OS === 'web' ? 34 : 10) + 10;
  const indicatorBottom = buttonBottom + 48 + 10;
  const sideOffset = width * 0.073;
  const skipStyle = isArabic
    ? { left: sideOffset }
    : { right: sideOffset };

  const completeOnboarding = () => {
    router.replace({ pathname: '/welcome', params: { lang: locale } });
  };

  const goNext = () => {
    if (pageIndex === slides[locale].length - 1) {
      completeOnboarding();
      return;
    }
    setPageIndex((current) => current + 1);
  };

  const featureSurface = colors.card;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar hidden />

      <View style={[styles.header, { top: headerTop }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'تخطي التهيئة' : 'Skip onboarding'}
          onPress={completeOnboarding}
          style={[
            styles.skipButton,
            skipStyle,
            {
              backgroundColor: colors.secondary,
            },
          ]}
          testID="onboarding-skip"
        >
          <Text style={[styles.skipText, { color: colors.foreground }]}>
            {isArabic ? 'تخطي' : 'Skip'}
          </Text>
        </Pressable>
        <Text style={[styles.brandName, { color: colors.foreground }]}>
          {isArabic ? 'عسل إسراء الملكي' : 'Esraa Royal Honey'}
        </Text>
      </View>

      <Image
        accessibilityLabel={
          isArabic
            ? 'منتجات عسل إسراء الملكي'
            : 'Esraa Royal Honey products'
        }
        resizeMode="cover"
        source={slideImages[pageIndex]}
        style={[
          styles.heroImage,
          {
            top: imageTop,
            width: imageWidth,
            height: imageHeight,
            borderColor: colors.border,
          },
        ]}
      />

      <View
        style={[
          styles.copy,
          {
            top: titleTop,
            paddingHorizontal: width * 0.075,
          },
        ]}
      >
        <Text
          style={[
            styles.title,
            {
              color: colors.foreground,
              fontSize: titleSize,
              lineHeight: titleLineHeight,
              writingDirection: direction,
            },
          ]}
        >
          {page.title}
        </Text>
        <Text
          style={[
            styles.description,
            {
              top: descriptionTop - titleTop,
              color: colors.mutedForeground,
              fontSize: descriptionSize,
              lineHeight: descriptionLineHeight,
              writingDirection: direction,
            },
          ]}
        >
          {page.description}
        </Text>
      </View>

      <View
        style={[
          styles.features,
          {
            top: featureTop,
            width: imageWidth,
          },
        ]}
      >
        {featureIcons.map((icon, index) => (
          <FeatureCard
            key={icon}
            icon={icon}
            label={featureLabels[locale][index]}
            color={colors.secondaryForeground}
            borderColor={colors.border}
            surfaceColor={featureSurface}
          />
        ))}
      </View>

      <View
        accessibilityRole="tablist"
        style={[
          styles.indicators,
          {
            bottom: indicatorBottom,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        {slides[locale].map((slide, index) => (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: index === pageIndex }}
            accessibilityLabel={
              isArabic ? `الصفحة ${index + 1}` : `Page ${index + 1}`
            }
            key={slide.title}
            onPress={() => setPageIndex(index)}
            style={styles.indicatorTouch}
            testID={`onboarding-indicator-${index + 1}`}
          >
            <View
              style={[
                styles.indicator,
                {
                  width: index === pageIndex ? 27 : 8,
                  backgroundColor:
                    index === pageIndex ? colors.primary : colors.border,
                },
              ]}
            />
          </Pressable>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          pageIndex === slides[locale].length - 1
            ? isArabic
              ? 'ابدأ مع عسل إسراء الملكي'
              : 'Start with Esraa Royal Honey'
            : isArabic
              ? 'التالي'
              : 'Next'
        }
        onPress={goNext}
        style={[
          styles.nextButton,
          {
            bottom: buttonBottom,
            backgroundColor: colors.foreground,
          },
        ]}
        testID="onboarding-next"
      >
        {isArabic ? (
          <MaterialCommunityIcons
            name="arrow-left"
            size={21}
            color={colors.card}
          />
        ) : null}
        <Text style={[styles.nextLabel, { color: colors.card }]}>
          {pageIndex === slides[locale].length - 1
            ? isArabic
              ? 'ابدأ'
              : 'Get started'
            : isArabic
              ? 'التالي'
              : 'Next'}
        </Text>
        {!isArabic ? (
          <MaterialCommunityIcons
            name="arrow-right"
            size={21}
            color={colors.card}
          />
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    overflow: 'hidden',
  },
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  skipButton: {
    position: 'absolute',
    minWidth: 64,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 12,
  },
  skipText: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
  },
  brandName: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 14,
    letterSpacing: -0.2,
  },
  heroImage: {
    position: 'absolute',
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 21,
  },
  copy: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  title: {
    textAlign: 'center',
    fontFamily: 'ElMessiri_700Bold',
  },
  description: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: 'Cairo_400Regular',
  },
  features: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  featureCard: {
    flex: 1,
    height: 70,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
  },
  featureLabel: {
    maxWidth: '95%',
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    textAlign: 'center',
  },
  indicators: {
    position: 'absolute',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 7,
    height: 12,
  },
  indicatorTouch: {
    minWidth: 13,
    height: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  indicator: {
    height: 8,
    borderRadius: 5,
  },
  nextButton: {
    position: 'absolute',
    left: '7.3%',
    right: '7.3%',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  nextLabel: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 16,
  },
});

import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import { useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Href, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';

type ActionVariant = 'primary' | 'secondary' | 'guest';

function WelcomeActionButton({
  label,
  icon,
  variant,
  isArabic,
  backgroundColor,
  foregroundColor,
  borderColor,
  onPress,
  testID,
}: {
  label: string;
  icon: 'login' | 'account-plus-outline' | 'compass-outline';
  variant: ActionVariant;
  isArabic: boolean;
  backgroundColor: string;
  foregroundColor: string;
  borderColor: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.actionButton,
        {
          backgroundColor,
          borderColor,
          flexDirection: isArabic ? 'row' : 'row-reverse',
          opacity: pressed ? 0.86 : 1,
        },
        variant === 'guest' && styles.guestButton,
      ]}
    >
      <Text
        style={[
          styles.actionLabel,
          {
            color: foregroundColor,
            writingDirection: isArabic ? 'rtl' : 'ltr',
          },
        ]}
      >
        {label}
      </Text>
      <MaterialCommunityIcons
        name={icon}
        size={19}
        color={foregroundColor}
      />
    </Pressable>
  );
}

export default function WelcomeScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const direction = isArabic ? 'rtl' : 'ltr';
  const compact = height < 760;
  const cardWidth = Math.min(width * (compact ? 0.8 : 0.87), 390);
  const imageHeight = cardWidth * (220 / 345);
  const [notice, setNotice] = useState('');
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const showGuestUnavailableMessage = () => {
    setNotice(
      isArabic
        ? 'التصفح كضيف سيتاح قريبًا.'
        : 'Guest browsing will be available soon.',
    );
  };

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
        },
      ]}
    >
      <StatusBar hidden />
      <ScrollView
        contentContainerStyle={[
          styles.page,
          {
            paddingTop: topInset,
            paddingBottom: bottomInset,
            paddingHorizontal: Math.max((width - cardWidth) / 2, 20),
          },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainContent, { width: cardWidth }]}>
          <View
            style={[
              styles.brandCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: Math.min(cardWidth * 0.075, 25),
              },
            ]}
          >
            <Image
              accessibilityLabel={
                isArabic
                  ? 'عسل ذهبي ينساب من ملعقة خشبية إلى كوب'
                  : 'Golden honey drizzling from a wooden dipper into a glass'
              }
              resizeMode="cover"
              source={require('../assets/images/welcome-honey-pour.jpg')}
              style={[
                styles.heroImage,
                {
                  width: cardWidth,
                  height: imageHeight,
                  borderTopLeftRadius: Math.min(cardWidth * 0.075, 25),
                  borderTopRightRadius: Math.min(cardWidth * 0.075, 25),
                },
              ]}
            />

            <View
              style={[
                styles.brandInfo,
                {
                  minHeight: Math.max(66, cardWidth * 0.19),
                  backgroundColor: colors.card,
                  flexDirection: isArabic ? 'row' : 'row-reverse',
                },
              ]}
            >
              <View style={styles.qualityBadge}>
                <Text
                  style={[
                    styles.badgeLabel,
                    {
                      backgroundColor: colors.accent,
                      color: colors.accentForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {isArabic ? 'جودة مضمونة' : 'Quality assured'}
                </Text>
              </View>

              <View
                style={[
                  styles.identityGroup,
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <View
                  style={[
                    styles.markTile,
                    { backgroundColor: colors.secondary },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="flower-outline"
                    size={22}
                    color={colors.foreground}
                  />
                </View>
                <View
                  style={[
                    styles.identityCopy,
                    { alignItems: isArabic ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  <Text
                    style={[styles.brand, { color: colors.foreground }]}
                  >
                    HoneyFlow
                  </Text>
                  <Text
                    style={[
                      styles.tagline,
                      {
                        color: colors.mutedForeground,
                        writingDirection: direction,
                      },
                    ]}
                  >
                    {isArabic ? 'عالم العسل الطبيعي' : 'Natural honey, naturally'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Text
            style={[
              styles.title,
              {
                color: colors.foreground,
                writingDirection: direction,
                fontSize: Math.min(Math.max(width * 0.058, 22), 27),
              },
            ]}
          >
            {isArabic ? 'أهلاً بك في هاني فلو' : 'Welcome to HoneyFlow'}
          </Text>
          <Text
            style={[
              styles.description,
              {
                color: colors.mutedForeground,
                writingDirection: direction,
              },
            ]}
          >
            {isArabic
              ? 'سجّل دخولك للاستفادة من الطلب السريع وأسعار الجملة والصيدليات، أو تصفّح المتجر مباشرة كضيف.'
              : 'Sign in for faster ordering and wholesale pricing, or browse the store as a guest.'}
          </Text>
        </View>

        <View style={[styles.actions, { width: cardWidth }]}>
          <WelcomeActionButton
            label={isArabic ? 'تسجيل الدخول' : 'Sign in'}
            icon="login"
            variant="primary"
            isArabic={isArabic}
            backgroundColor={primaryBackground}
            foregroundColor={primaryForeground}
            borderColor={primaryBackground}
            onPress={() =>
              router.push({
                pathname: '/login',
                params: { lang: isArabic ? 'ar' : 'en' },
              })
            }
            testID="welcome-sign-in"
          />
          <WelcomeActionButton
            label={isArabic ? 'إنشاء حساب جديد' : 'Create an account'}
            icon="account-plus-outline"
            variant="secondary"
            isArabic={isArabic}
            backgroundColor={colors.card}
            foregroundColor={colors.foreground}
            borderColor={colors.border}
            onPress={() =>
              router.push(
                `/register?placeholder=register&lang=${isArabic ? 'ar' : 'en'}` as Href,
              )
            }
            testID="welcome-register"
          />

          <View
            style={[
              styles.divider,
              { flexDirection: isArabic ? 'row' : 'row-reverse' },
            ]}
          >
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'أو' : 'or'}
            </Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>

          <WelcomeActionButton
            label={isArabic ? 'المتابعة كضيف' : 'Continue as guest'}
            icon="compass-outline"
            variant="guest"
            isArabic={isArabic}
            backgroundColor={colors.secondary}
            foregroundColor={colors.foreground}
            borderColor={colors.border}
            onPress={showGuestUnavailableMessage}
            testID="welcome-guest"
          />
          <Text
            style={[
              styles.footer,
              { color: colors.mutedForeground, writingDirection: direction },
            ]}
          >
            {isArabic
              ? 'يمكنك تصفّح التصنيفات والبحث ومعاينة المنتجات بدون تسجيل.'
              : 'Browse categories, search, and preview products without signing in.'}
          </Text>
          {notice ? (
            <Text
              accessibilityRole="alert"
              style={[styles.notice, { color: colors.primary }]}
            >
              {notice}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  page: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mainContent: {
    alignItems: 'center',
  },
  brandCard: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#55381F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  heroImage: {
    alignSelf: 'center',
  },
  brandInfo: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    gap: 8,
  },
  qualityBadge: {
    flex: 1,
    alignItems: 'flex-start',
  },
  badgeLabel: {
    overflow: 'hidden',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
  },
  identityGroup: {
    alignItems: 'center',
    gap: 9,
  },
  markTile: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCopy: {
    justifyContent: 'center',
    gap: 2,
  },
  brand: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  },
  tagline: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
    lineHeight: 33,
    marginTop: 18,
  },
  description: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 6,
  },
  actions: {
    marginTop: 20,
    gap: 10,
    alignItems: 'stretch',
  },
  actionButton: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  guestButton: {
    minHeight: 52,
  },
  actionLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
    textAlign: 'center',
  },
  divider: {
    height: 22,
    alignItems: 'center',
    gap: 11,
  },
  dividerLine: {
    height: StyleSheet.hairlineWidth,
    flex: 1,
  },
  dividerLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
  },
  footer: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 1,
  },
  notice: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    textAlign: 'center',
  },
});

import { useRef, useState } from 'react';
import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import {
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
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  normalizeEmail,
  useRegisterUser,
} from '@workspace/api-client-react';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { useAuth } from '@/providers/AuthProvider';

type AccountType = 'customer' | 'merchant' | 'pharmacist';

type AccountOption = {
  id: AccountType;
  icon: 'account-outline' | 'storefront-outline' | 'medical-bag';
  title: { ar: string; en: string };
  description: { ar: string; en: string };
};

const accountOptions: AccountOption[] = [
  {
    id: 'customer',
    icon: 'account-outline',
    title: { ar: 'عميل عادي', en: 'Regular Customer' },
    description: {
      ar: 'للشراء إلك ولعيلتك، مع خليتك وعروض المتجر.',
      en: 'Shop for yourself and your family, with your hive and store offers.',
    },
  },
  {
    id: 'merchant',
    icon: 'storefront-outline',
    title: { ar: 'تاجر (جملة)', en: 'Merchant (Wholesale)' },
    description: {
      ar: 'أسعار خاصة للمحلات. بالخطوة الجاية منطلب منك رقم السجل التجاري، وفيك ترفق صورته.',
      en: 'Trade prices for shops. Next we ask for your commercial register number, and you can attach its picture.',
    },
  },
  {
    id: 'pharmacist',
    icon: 'medical-bag',
    title: { ar: 'صيدلي / صيدلية', en: 'Pharmacist / Pharmacy' },
    description: {
      ar: 'أسعار خاصة للصيدليات. بالخطوة الجاية منطلب منك رقم النقابة وصورة الترخيص.',
      en: 'Pharmacy prices. Next we ask for your syndicate number and a picture of the licence.',
    },
  },
];


function getRegistrationErrorField(error: unknown): string | null {
  if (!error || typeof error !== 'object' || !('data' in error)) return null;
  const data = (error as { data?: unknown }).data;
  if (!data || typeof data !== 'object') return null;

  const details = data as { code?: unknown; field?: unknown };
  switch (details.code) {
    case 'EMAIL_ALREADY_REGISTERED':
    case 'INVALID_EMAIL':
      return 'email';
    case 'PHONE_ALREADY_REGISTERED':
    case 'INVALID_PHONE':
      return 'phone';
    case 'EMAIL_OR_PHONE_ALREADY_REGISTERED':
      return 'contact';
    case 'INVALID_FULL_NAME':
      return 'name';
    case 'INVALID_CITY':
      return 'city';
    case 'INVALID_PASSWORD':
      return 'password';
  }

  if (typeof details.field !== 'string') return null;
  const fieldMap: Record<string, string> = {
    fullName: 'name',
    phone: 'phone',
    email: 'email',
    city: 'city',
    password: 'password',
  };
  return fieldMap[details.field] ?? null;
}

function AccountOptionCard({
  option,
  isArabic,
  selected,
  onPress,
  cardColor,
  borderColor,
  selectedBorderColor,
  textColor,
  mutedColor,
  iconTileColor,
  selectedColor,
}: {
  option: AccountOption;
  isArabic: boolean;
  selected: boolean;
  onPress: () => void;
  cardColor: string;
  borderColor: string;
  selectedBorderColor: string;
  textColor: string;
  mutedColor: string;
  iconTileColor: string;
  selectedColor: string;
}) {
  const label = isArabic ? option.title.ar : option.title.en;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.optionCard,
        {
          backgroundColor: cardColor,
          borderColor: selected ? selectedBorderColor : borderColor,
          borderWidth: selected ? 2 : StyleSheet.hairlineWidth,
          flexDirection: isArabic ? 'row' : 'row-reverse',
          opacity: pressed ? 0.92 : 1,
        },
      ]}
      testID={`account-type-${option.id}`}
    >
      <MaterialCommunityIcons
        name={selected ? 'check-circle' : 'circle-outline'}
        size={20}
        color={selected ? selectedColor : borderColor}
      />

      <View
        style={[
          styles.optionCopy,
          { alignItems: isArabic ? 'flex-end' : 'flex-start' },
        ]}
      >
        <Text
          style={[
            styles.optionTitle,
            {
              color: textColor,
              textAlign: isArabic ? 'right' : 'left',
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {label}
        </Text>
        <Text
          style={[
            styles.optionDescription,
            {
              color: mutedColor,
              textAlign: isArabic ? 'right' : 'left',
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {isArabic ? option.description.ar : option.description.en}
        </Text>
      </View>

      <View
        style={[
          styles.iconTile,
          { backgroundColor: iconTileColor },
        ]}
      >
        <MaterialCommunityIcons
          name={option.icon}
          size={23}
          color={textColor}
        />
      </View>
    </Pressable>
  );
}

export default function AccountTypeScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const {
    registrationDraft,
    setRegistrationDraft,
    setPendingVerification,
    saveSession,
    clearAuthFlow,
  } = useAuth();
  const registerMutation = useRegisterUser();
  const registrationInFlight = useRef(false);
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(width - 40, 460);
  const buttonBottom = Math.max(bottomInset, 12) + 12;
  const [selectedType, setSelectedType] =
    useState<AccountType>('customer');
  const [feedback, setFeedback] = useState('');
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const continueToNextStep = async () => {
    if (!registrationDraft) {
      setFeedback(
        isArabic
          ? 'أكمل بيانات التسجيل أولًا.'
          : 'Complete the registration details first.',
      );
      router.replace({
        pathname: '/register',
        params: { lang: isArabic ? 'ar' : 'en' },
      });
      return;
    }

    if (registrationInFlight.current || registerMutation.isPending) return;
    registrationInFlight.current = true;
    setFeedback('');
    const normalizedEmail = normalizeEmail(registrationDraft.email);
    try {
      const result = await registerMutation.mutateAsync({
        data: {
          ...registrationDraft,
          email: normalizedEmail,
          accountType: selectedType,
        },
      });
      if (result.session) {
        await saveSession(result.session.accessToken);
        clearAuthFlow();
        router.replace({
          pathname: result.user.businessFileNeeded ? '/professional-registration' : '/home',
          params: { lang: isArabic ? 'ar' : 'en' },
        });
        return;
      }
      // Only when the store turns codes on (STORE_AUTH_CODES).
      setRegistrationDraft(null);
      setPendingVerification({
        contact: normalizedEmail,
        channel: 'email',
        purpose: 'registration',
        delivery: result.verification,
      });
      router.replace({
        pathname: '/otp-verification',
        params: { contactType: 'email', lang: isArabic ? 'ar' : 'en' },
      });
    } catch (error) {
      if (__DEV__) {
        const apiError = error as {
          name?: string;
          status?: number;
          method?: string;
          data?: { code?: string } | null;
        };
        console.error('[HoneyFlow] Account registration request failed', {
          timestamp: new Date().toISOString(),
          method: apiError?.method ?? 'POST',
          path: '/api/auth/register',
          status: apiError?.status ?? null,
          code: apiError?.data?.code ?? null,
          errorType:
            apiError?.name ??
            (error instanceof Error ? error.name : 'UnknownError'),
        });
      }
      const field = getRegistrationErrorField(error);
      if (field) {
        router.replace({
          pathname: '/register',
          params: {
            lang: isArabic ? 'ar' : 'en',
            serverError: field,
          },
        });
        return;
      }
      setFeedback(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic
            ? 'تعذر إنشاء الحساب. حاول مجددًا.'
            : 'Could not create your account. Try again.',
        ),
      );
    } finally {
      registrationInFlight.current = false;
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar hidden />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.page,
          {
            paddingTop: topInset,
            paddingBottom: buttonBottom + 68,
            paddingHorizontal: 20,
          },
        ]}
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.header,
            {
              width: cardWidth,
              flexDirection: isArabic ? 'row' : 'row-reverse',
            },
          ]}
        >
          <Text
            style={[
              styles.stepBadge,
              {
                color: colors.foreground,
                backgroundColor: colors.secondary,
                writingDirection: direction,
              },
            ]}
          >
            {isArabic ? 'الخطوة 2 من 2' : 'Step 2 of 2'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isArabic ? 'العودة إلى التسجيل' : 'Back to registration'
            }
            onPress={() =>
              router.replace({
                pathname: '/register',
                params: { lang: isArabic ? 'ar' : 'en' },
              })
            }
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="account-type-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
        </View>

        <View style={styles.content}>
          <Text
            style={[
              styles.title,
              {
                color: colors.foreground,
                fontSize: Math.min(Math.max(width * 0.06, 23), 29),
                textAlign: isArabic ? 'right' : 'left',
                writingDirection: direction,
              },
            ]}
          >
            {isArabic ? 'اختر نوع حسابك' : 'Choose your account type'}
          </Text>
          <Text
            style={[
              styles.subtitle,
              {
                color: colors.mutedForeground,
                textAlign: isArabic ? 'right' : 'left',
                writingDirection: direction,
              },
            ]}
          >
            {isArabic
              ? 'اختر النوع واكبس متابعة، وبيصير حسابك جاهز.'
              : 'Choose the type and continue, and your account is ready.'}
          </Text>

          <View
            accessibilityRole="radiogroup"
            style={[styles.options, { width: cardWidth }]}
          >
            {accountOptions.map((option) => (
              <AccountOptionCard
                key={option.id}
                option={option}
                isArabic={isArabic}
                selected={selectedType === option.id}
                onPress={() => setSelectedType(option.id)}
                cardColor={colors.card}
                borderColor={colors.border}
                selectedBorderColor={colors.primary}
                textColor={colors.foreground}
                mutedColor={colors.mutedForeground}
                iconTileColor={colors.secondary}
                selectedColor={colors.primary}
              />
            ))}
          </View>
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          isArabic
            ? 'تأكيد نوع الحساب والمتابعة'
            : 'Confirm account type and continue'
        }
        onPress={continueToNextStep}
        disabled={registerMutation.isPending}
        accessibilityState={{
          disabled: registerMutation.isPending,
          busy: registerMutation.isPending,
        }}
        style={({ pressed }) => [
          styles.continueButton,
          {
            width: cardWidth,
            bottom: buttonBottom,
            backgroundColor: primaryBackground,
            opacity: pressed || registerMutation.isPending ? 0.72 : 1,
          },
        ]}
        testID="account-type-continue"
      >
        <View
          style={[
            styles.continueContent,
            { flexDirection: isArabic ? 'row-reverse' : 'row' },
          ]}
        >
          <Text
            style={[
              styles.continueLabel,
              { color: primaryForeground, writingDirection: direction },
            ]}
          >
            {registerMutation.isPending
              ? isArabic
                ? 'جارٍ إنشاء الحساب…'
                : 'Creating account…'
              : isArabic
                ? 'تأكيد نوع الحساب والمتابعة'
                : 'Confirm account type and continue'}
          </Text>
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-left' : 'arrow-right'}
            size={20}
            color={primaryForeground}
          />
        </View>
      </Pressable>
      {feedback ? (
        <Text
          accessibilityRole="alert"
          style={[
            styles.feedback,
            {
              color: colors.destructive,
              bottom: buttonBottom + 54,
              width: cardWidth,
              writingDirection: direction,
            },
          ]}
        >
          {feedback}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  page: {
    flexGrow: 1,
    alignItems: 'center',
  },
  header: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBadge: {
    overflow: 'hidden',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    paddingVertical: 22,
  },
  title: {
    fontFamily: 'ElMessiri_700Bold',
    lineHeight: 35,
  },
  subtitle: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 1,
    marginBottom: 20,
  },
  options: {
    alignSelf: 'center',
    gap: 11,
  },
  optionCard: {
    minHeight: 98,
    borderRadius: 16,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#4A2C1A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 8,
    elevation: 1,
  },
  optionCopy: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  optionTitle: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 15,
    lineHeight: 21,
  },
  optionDescription: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 15,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButton: {
    position: 'absolute',
    alignSelf: 'center',
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  continueContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  continueLabel: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 14,
    textAlign: 'center',
  },
  feedback: {
    position: 'absolute',
    alignSelf: 'center',
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
});

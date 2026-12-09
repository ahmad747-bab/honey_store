import { useState } from 'react';
import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import {
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';
import { WebAwareForm } from '@/components/WebAwareForm';

const syrianCities = [
  { ar: 'دمشق', en: 'Damascus' },
  { ar: 'حلب', en: 'Aleppo' },
  { ar: 'إدلب', en: 'Idlib' },
  { ar: 'درعا', en: 'Daraa' },
  { ar: 'حمص', en: 'Homs' },
  { ar: 'حماة', en: 'Hama' },
  { ar: 'اللاذقية', en: 'Latakia' },
  { ar: 'طرطوس', en: 'Tartus' },
  { ar: 'دير الزور', en: 'Deir ez-Zor' },
  { ar: 'الرقة', en: 'Raqqa' },
  { ar: 'الحسكة', en: 'Hasakah' },
  { ar: 'القنيطرة', en: 'Quneitra' },
  { ar: 'السويداء', en: 'As-Suwayda' },
  { ar: 'ريف دمشق', en: 'Rif Dimashq' },
] as const;

type RegisterField = 'name' | 'phone' | 'email' | 'city' | 'password' | 'terms';

export default function RegisterScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const { registrationDraft, setRegistrationDraft } = useAuth();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(Math.max(width * 0.74, 280), 420, width - 40);
  const [fullName, setFullName] = useState(registrationDraft?.fullName ?? '');
  const [phone, setPhone] = useState(registrationDraft?.phone ?? '');
  const [email, setEmail] = useState(registrationDraft?.email ?? '');
  const [city, setCity] = useState(registrationDraft?.city ?? '');
  const [password, setPassword] = useState(registrationDraft?.password ?? '');
  const [termsAccepted, setTermsAccepted] = useState(
    registrationDraft?.acceptedTerms ?? false,
  );
  const [citiesOpen, setCitiesOpen] = useState(false);
  const [errorField, setErrorField] = useState<RegisterField | null>(null);
  const [feedback, setFeedback] = useState('');
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const clearFeedback = () => {
    setErrorField(null);
    setFeedback('');
  };

  const continueToAccountType = () => {
    if (!fullName.trim()) {
      setErrorField('name');
      setFeedback(isArabic ? 'أدخل الاسم الكامل.' : 'Enter your full name.');
      return;
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 9 || phoneDigits.length > 15) {
      setErrorField('phone');
      setFeedback(
        isArabic
          ? 'أدخل رقم جوال صحيحًا.'
          : 'Enter a valid phone number.',
      );
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorField('email');
      setFeedback(
        isArabic
          ? 'أدخل بريدًا إلكترونيًا صحيحًا.'
          : 'Enter a valid email address.',
      );
      return;
    }

    if (!city) {
      setErrorField('city');
      setFeedback(isArabic ? 'اختر المدينة.' : 'Select a city.');
      setCitiesOpen(true);
      return;
    }

    if (password.length < 8) {
      setErrorField('password');
      setFeedback(
        isArabic
          ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
          : 'Password must be at least 8 characters.',
      );
      return;
    }

    if (!termsAccepted) {
      setErrorField('terms');
      setFeedback(
        isArabic
          ? 'يجب الموافقة على الشروط وسياسة الخصوصية للمتابعة.'
          : 'Accept the terms and privacy policy to continue.',
      );
      return;
    }

    setRegistrationDraft({
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      city,
      password,
      acceptedTerms: true,
    });
    router.push({
      pathname: '/account-type',
      params: { lang: isArabic ? 'ar' : 'en' },
    });
  };

  const fieldShell = (field: RegisterField) => ({
    borderColor:
      errorField === field ? colors.destructive : colors.border,
    backgroundColor: colors.card,
  });

  const selectCity = (value: string) => {
    setCity(value);
    setCitiesOpen(false);
    clearFeedback();
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar hidden />
      <KeyboardAwareScrollViewCompat
        style={styles.scroll}
        contentContainerStyle={[
          styles.page,
          {
            paddingTop: topInset,
            paddingBottom: bottomInset,
            paddingHorizontal: 20,
          },
        ]}
        bottomOffset={88}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.header,
            {
              flexDirection: isArabic ? 'row' : 'row-reverse',
              width: cardWidth,
            },
          ]}
        >
          <View
            style={[
              styles.stepBadge,
              { backgroundColor: colors.secondary },
            ]}
          >
            <Text
              style={[
                styles.stepText,
                { color: colors.foreground, writingDirection: direction },
              ]}
            >
              {isArabic ? 'الخطوة 1 من 2' : 'Step 1 of 2'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabic ? 'العودة إلى تسجيل الدخول' : 'Back to sign in'}
            onPress={() =>
              router.replace({
                pathname: '/login',
                params: { lang: isArabic ? 'ar' : 'en' },
              })
            }
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="register-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
        </View>

        <View style={styles.centerArea}>
          <WebAwareForm
            onSubmit={continueToAccountType}
            style={[
              styles.card,
              {
                width: cardWidth,
                backgroundColor: colors.card,
                borderColor: colors.border,
                shadowColor: colors.foreground,
              },
            ]}
          >
            <Text
              style={[
                styles.title,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic ? 'إنشاء حساب جديد' : 'Create a new account'}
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
                ? 'أدخل بياناتك الأساسية للبدء في HoneyFlow'
                : 'Enter your basic details to get started with HoneyFlow'}
            </Text>

            <View style={styles.fields}>
              <Text style={[styles.label, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'الاسم الكامل' : 'Full name'}
              </Text>
              <TextInput
                accessibilityLabel={isArabic ? 'الاسم الكامل' : 'Full name'}
                autoCapitalize="words"
                autoCorrect={false}
                onChangeText={(value) => {
                  setFullName(value);
                  clearFeedback();
                }}
                onSubmitEditing={
                  Platform.OS === 'web' ? continueToAccountType : undefined
                }
                placeholder={isArabic ? 'مثال: سارة عبدالعزيز' : 'Example: Sara Aziz'}
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.textInput,
                  styles.plainInput,
                  fieldShell('name'),
                  {
                    color: colors.foreground,
                    textAlign: isArabic ? 'right' : 'left',
                    writingDirection: direction,
                  },
                ]}
                testID="register-name-input"
                value={fullName}
              />

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'رقم الجوال' : 'Phone number'}
              </Text>
              <View
                style={[
                  styles.iconInput,
                  fieldShell('phone'),
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <MaterialCommunityIcons
                  name="cellphone"
                  size={19}
                  color={colors.foreground}
                />
                <TextInput
                  accessibilityLabel={isArabic ? 'رقم الجوال' : 'Phone number'}
                  autoCapitalize="none"
                  keyboardType="phone-pad"
                  onChangeText={(value) => {
                    setPhone(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={
                    Platform.OS === 'web' ? continueToAccountType : undefined
                  }
                  placeholder="05XXXXXXXX"
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
                  style={[
                    styles.textInput,
                    styles.iconTextInput,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="register-phone-input"
                  textContentType="telephoneNumber"
                  value={phone}
                />
              </View>

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'البريد الإلكتروني' : 'Email address'}
              </Text>
              <View
                style={[
                  styles.iconInput,
                  fieldShell('email'),
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <MaterialCommunityIcons
                  name="email-outline"
                  size={19}
                  color={colors.foreground}
                />
                <TextInput
                  accessibilityLabel={isArabic ? 'البريد الإلكتروني' : 'Email address'}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onChangeText={(value) => {
                    setEmail(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={
                    Platform.OS === 'web' ? continueToAccountType : undefined
                  }
                  placeholder="you@domain.com"
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
                  style={[
                    styles.textInput,
                    styles.iconTextInput,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="register-email-input"
                  textContentType="emailAddress"
                  value={email}
                />
              </View>

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'المدينة' : 'City'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: citiesOpen }}
                accessibilityLabel={
                  city
                    ? `${isArabic ? 'المدينة' : 'City'}: ${city}`
                    : isArabic
                      ? 'اختر المدينة'
                      : 'Select a city'
                }
                onPress={() => {
                  setCitiesOpen((open) => !open);
                  setErrorField(null);
                }}
                style={[
                  styles.iconInput,
                  fieldShell('city'),
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
                testID="register-city-dropdown"
              >
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={21}
                  color={colors.foreground}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.cityValue,
                    {
                      color: city ? colors.foreground : colors.mutedForeground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                >
                  {city ||
                    (isArabic ? 'اختر المدينة' : 'Select a city')}
                </Text>
              </Pressable>
              {citiesOpen ? (
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={[
                    styles.cityOptions,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="register-city-options"
                >
                  {syrianCities.map((item) => {
                    const label = isArabic ? item.ar : item.en;
                    const selected = city === label;
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={item.en}
                        onPress={() => selectCity(label)}
                        style={[
                          styles.cityOption,
                          {
                            backgroundColor: selected
                              ? colors.secondary
                              : colors.card,
                            borderBottomColor: colors.border,
                          },
                        ]}
                        testID={`register-city-${item.en
                          .toLowerCase()
                          .replaceAll(' ', '-')}`}
                      >
                        <Text
                          style={[
                            styles.cityOptionText,
                            {
                              color: colors.foreground,
                              textAlign: isArabic ? 'right' : 'left',
                              writingDirection: direction,
                            },
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'كلمة المرور' : 'Password'}
              </Text>
              <View
                style={[
                  styles.iconInput,
                  fieldShell('password'),
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <MaterialCommunityIcons
                  name="lock-outline"
                  size={19}
                  color={colors.foreground}
                />
                <TextInput
                  accessibilityLabel={isArabic ? 'كلمة المرور' : 'Password'}
                  autoCapitalize="none"
                  onChangeText={(value) => {
                    setPassword(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={
                    Platform.OS === 'web' ? continueToAccountType : undefined
                  }
                  placeholder={isArabic ? '8 أحرف على الأقل' : 'At least 8 characters'}
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="done"
                  secureTextEntry
                  style={[
                    styles.textInput,
                    styles.iconTextInput,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="register-password-input"
                  textContentType="newPassword"
                  value={password}
                />
              </View>
            </View>

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: termsAccepted }}
              onPress={() => {
                setTermsAccepted((accepted) => !accepted);
                clearFeedback();
              }}
              style={[
                styles.termsRow,
                { flexDirection: isArabic ? 'row' : 'row-reverse' },
              ]}
              testID="register-terms-checkbox"
            >
              <Text
                style={[
                  styles.termsText,
                  {
                    color: colors.mutedForeground,
                    writingDirection: direction,
                  },
                ]}
              >
                {isArabic
                  ? 'أوافق على الشروط والأحكام وسياسة الخصوصية الخاصة بتطبيق HoneyFlow'
                  : 'I agree to HoneyFlow’s terms and privacy policy'}
              </Text>
              <MaterialCommunityIcons
                name={termsAccepted ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={18}
                color={termsAccepted ? colors.primary : colors.mutedForeground}
              />
            </Pressable>

            {feedback ? (
              <Text
                accessibilityRole="alert"
                style={[
                  styles.feedback,
                  {
                    color: colors.destructive,
                    writingDirection: direction,
                  },
                ]}
              >
                {feedback}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={continueToAccountType}
              style={({ pressed }) => [
                styles.continueButton,
                {
                  backgroundColor: primaryBackground,
                  opacity: pressed ? 0.86 : 1,
                },
              ]}
              testID="register-continue"
            >
              <View
                style={[
                  styles.continueContent,
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <Text
                  style={[
                    styles.continueText,
                    {
                      color: primaryForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {isArabic
                    ? 'متابعة لاختيار نوع الحساب'
                    : 'Continue to choose account type'}
                </Text>
                <MaterialCommunityIcons
                  name={isArabic ? 'arrow-left' : 'arrow-right'}
                  size={19}
                  color={primaryForeground}
                />
              </View>
            </Pressable>
          </WebAwareForm>
        </View>

        <View
          style={[
            styles.loginRow,
            {
              width: cardWidth,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Text
            style={[
              styles.loginPrompt,
              { color: colors.mutedForeground, writingDirection: direction },
            ]}
          >
            {isArabic ? 'لديك حساب بالفعل؟' : 'Already have an account?'}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              router.replace({
                pathname: '/login',
                params: { lang: isArabic ? 'ar' : 'en' },
              })
            }
            testID="register-login"
          >
            <Text
              style={[
                styles.loginLink,
                { color: colors.foreground, writingDirection: direction },
              ]}
            >
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAwareScrollViewCompat>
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
    minHeight: 30,
    borderRadius: 18,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  stepText: {
    fontFamily: 'Inter_500Medium',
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
  centerArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 20,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.055,
    shadowRadius: 16,
    elevation: 2,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 23,
    lineHeight: 30,
  },
  subtitle: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
    lineHeight: 19,
  },
  fields: {
    marginTop: 17,
  },
  label: {
    fontFamily: 'Inter_500Medium',
    fontSize: 11,
    lineHeight: 16,
  },
  followingLabel: {
    marginTop: 11,
  },
  textInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
  },
  plainInput: {
    marginTop: 4,
  },
  iconInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    marginTop: 4,
  },
  iconTextInput: {
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    paddingHorizontal: 0,
  },
  cityValue: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
  },
  cityOptions: {
    maxHeight: 176,
    borderWidth: 1,
    borderRadius: 12,
    marginTop: 5,
    overflow: 'hidden',
  },
  cityOption: {
    minHeight: 39,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cityOptionText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
  termsRow: {
    alignItems: 'center',
    gap: 7,
    marginTop: 13,
  },
  termsText: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 16,
  },
  feedback: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 7,
  },
  continueButton: {
    minHeight: 48,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
    paddingHorizontal: 10,
  },
  continueContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  continueText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 13,
    textAlign: 'center',
  },
  loginRow: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  loginPrompt: {
    fontFamily: 'Inter_400Regular',
    fontSize: 12,
  },
  loginLink: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});

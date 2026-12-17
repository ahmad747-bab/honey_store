import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import {
  Keyboard,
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
import { normalizeRegistrationPhone } from '@/lib/registration-validation';
import { isValidEmail, normalizeEmail } from '@workspace/api-client-react';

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

type RegisterField =
  | 'name'
  | 'phone'
  | 'email'
  | 'city'
  | 'password'
  | 'terms'
  | 'contact';

export default function RegisterScreen() {
  const { lang, serverError } = useLocalSearchParams<{
    lang?: string;
    serverError?: string | string[];
  }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const { registrationDraft, setRegistrationDraft } = useAuth();
  const phoneInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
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
  const [passwordVisible, setPasswordVisible] = useState(false);
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const clearFeedback = () => {
    setErrorField(null);
    setFeedback('');
  };

  useEffect(() => {
    const errorKey = Array.isArray(serverError) ? serverError[0] : serverError;
    if (!errorKey) return;

    const errors: Record<
      string,
      { field: RegisterField; ar: string; en: string }
    > = {
      name: {
        field: 'name',
        ar: 'أدخل الاسم الكامل بشكل صحيح.',
        en: 'Enter a valid full name.',
      },
      phone: {
        field: 'phone',
        ar: 'أدخل رقم جوال سوريًا أو رقمًا دوليًا صحيحًا.',
        en: 'Enter a valid Syrian mobile or international number.',
      },
      email: {
        field: 'email',
        ar: 'هذا البريد الإلكتروني مستخدم بالفعل، جرّب تسجيل الدخول أو استخدم بريدًا آخر.',
        en: 'This email address is already in use. Try signing in or use another email.',
      },
      city: {
        field: 'city',
        ar: 'اختر مدينة صحيحة.',
        en: 'Select a valid city.',
      },
      password: {
        field: 'password',
        ar: 'تحقق من شروط كلمة المرور وحاول مجددًا.',
        en: 'Check the password requirements and try again.',
      },
      contact: {
        field: 'contact',
        ar: 'البريد الإلكتروني أو رقم الجوال مسجل مسبقًا.',
        en: 'This email address or phone number is already registered.',
      },
    };
    const error = errors[errorKey];
    if (error) {
      setErrorField(error.field);
      setFeedback(isArabic ? error.ar : error.en);
    }
    router.setParams({ serverError: undefined });
  }, [isArabic, serverError]);

  const fieldError = (field: Exclude<RegisterField, 'contact'>) =>
    errorField === field && feedback ? (
      <Text
        accessibilityRole="alert"
        style={[
          styles.inlineError,
          {
            color: colors.destructive,
            writingDirection: direction,
            textAlign: isArabic ? 'right' : 'left',
          },
        ]}
      >
        {feedback}
      </Text>
    ) : null;

  const continueToAccountType = () => {
    const normalizedName = fullName.trim();
    if (normalizedName.length < 2 || normalizedName.length > 160) {
      setErrorField('name');
      setFeedback(
        isArabic
          ? 'أدخل اسمًا من حرفين على الأقل وبحد أقصى 160 حرفًا.'
          : 'Enter a name between 2 and 160 characters.',
      );
      return;
    }

    const normalizedPhone = normalizeRegistrationPhone(phone);
    if (!normalizedPhone) {
      setErrorField('phone');
      setFeedback(
        isArabic
          ? 'أدخل رقمًا سوريًا بصيغة 09XXXXXXXX أو +9639XXXXXXXX، أو رقمًا دوليًا بصيغة + أو 00.'
          : 'Enter a Syrian number as 09XXXXXXXX or +9639XXXXXXXX, or an international number starting with + or 00.',
      );
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setErrorField('email');
      setFeedback(
        isArabic
          ? 'يرجى إدخال البريد الإلكتروني.'
          : 'Please enter your email address.',
      );
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setErrorField('email');
      setFeedback(isArabic ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'The email address format is invalid.');
      return;
    }

    if (city.trim().length < 2 || city.trim().length > 120) {
      setErrorField('city');
      setFeedback(isArabic ? 'اختر المدينة.' : 'Select a city.');
      setCitiesOpen(true);
      return;
    }

    if (!password.trim()) {
      setErrorField('password');
      setFeedback(
        isArabic
          ? 'كلمة المرور لا يمكن أن تكون فارغة.'
          : 'Password cannot be empty.',
      );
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

    if (password.length > 128) {
      setErrorField('password');
      setFeedback(
        isArabic
          ? 'يجب ألا تتجاوز كلمة المرور 128 حرفًا.'
          : 'Password must be no more than 128 characters.',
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
      fullName: normalizedName,
      phone: normalizedPhone,
      email: normalizedEmail,
      city: city.trim(),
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
    passwordInputRef.current?.focus();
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
                onSubmitEditing={() => phoneInputRef.current?.focus()}
                returnKeyType="next"
                maxLength={160}
                placeholder={isArabic ? 'أدخل اسمك الكامل' : 'Enter your full name'}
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
              {fieldError('name')}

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
                  maxLength={24}
                  onChangeText={(value) => {
                    setPhone(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                  placeholder={
                    isArabic
                      ? '09XXXXXXXX / +9639XXXXXXXX'
                      : '09XXXXXXXX or +9639XXXXXXXX'
                  }
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
                  ref={phoneInputRef}
                  style={[
                    styles.textInput,
                    styles.iconTextInput,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: 'ltr',
                    },
                  ]}
                  testID="register-phone-input"
                  textContentType="telephoneNumber"
                  value={phone}
                />
              </View>
              {fieldError('phone')}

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
                  maxLength={260}
                  onChangeText={(value) => {
                    setEmail(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={() => {
                    emailInputRef.current?.blur();
                    Keyboard.dismiss();
                    setCitiesOpen(true);
                  }}
                  placeholder={
                    isArabic ? 'أدخل بريدك الإلكتروني' : 'Enter your email address'
                  }
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
                  ref={emailInputRef}
                  style={[
                    styles.textInput,
                    styles.iconTextInput,
                    {
                      color: colors.foreground,
                      textAlign: 'left',
                      writingDirection: 'ltr',
                    },
                  ]}
                  testID="register-email-input"
                  textContentType="emailAddress"
                  value={email}
                />
              </View>
              {fieldError('email')}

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
                  clearFeedback();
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
              {fieldError('city')}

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
                  maxLength={128}
                  onChangeText={(value) => {
                    setPassword(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={continueToAccountType}
                  placeholder={isArabic ? 'أدخل كلمة المرور' : 'Enter your password'}
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="go"
                  ref={passwordInputRef}
                  secureTextEntry={!passwordVisible}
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
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    passwordVisible
                      ? isArabic
                        ? 'إخفاء كلمة المرور'
                        : 'Hide password'
                      : isArabic
                        ? 'إظهار كلمة المرور'
                        : 'Show password'
                  }
                  onPress={() => setPasswordVisible((visible) => !visible)}
                  style={styles.visibilityButton}
                  testID="register-password-visibility"
                >
                  <MaterialCommunityIcons
                    name={passwordVisible ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={colors.mutedForeground}
                  />
                </Pressable>
              </View>
              <Text
                style={[
                  styles.passwordHint,
                  {
                    color: colors.mutedForeground,
                    writingDirection: direction,
                    textAlign: isArabic ? 'right' : 'left',
                  },
                ]}
              >
                {isArabic
                  ? 'أنشئ كلمة مرور قوية لحماية حسابك. استخدم من 8 إلى 128 حرفًا.'
                  : 'Create a strong password to protect your account. Use 8–128 characters.'}
              </Text>
              {fieldError('password')}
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

            {feedback && (!errorField || errorField === 'contact' || errorField === 'terms') ? (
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
  inlineError: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
    textAlign: 'left',
  },
  passwordHint: {
    fontFamily: 'Inter_400Regular',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  visibilityButton: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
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

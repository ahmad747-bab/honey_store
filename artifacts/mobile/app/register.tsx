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
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useSignedInGoesHome } from '@/hooks/useSignedInGoesHome';
import { useAuth } from '@/providers/AuthProvider';
import { WebAwareForm } from '@/components/WebAwareForm';
import { normalizeRegistrationPhone } from '@/lib/registration-validation';
import {
  registerCopy,
  registerValidationMessages,
  type RegisterValidationKey,
} from '@/lib/register-copy';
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
  | 'confirmPassword'
  | 'terms'
  | 'contact';

export default function RegisterScreen() {
  const { serverError } = useLocalSearchParams<{
    serverError?: string | string[];
  }>();
  const locale = useAppPreferences().locale;
  const isArabic = locale === 'ar';
  const copy = registerCopy[locale];
  const validationMessages = registerValidationMessages[locale];
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const { registrationDraft, setRegistrationDraft } = useAuth();
  useSignedInGoesHome();
  const phoneInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmPasswordInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(Math.max(width * 0.74, 280), 420, width - 40);
  const [fullName, setFullName] = useState(registrationDraft?.fullName ?? '');
  const [phone, setPhone] = useState(registrationDraft?.phone ?? '');
  const [email, setEmail] = useState(registrationDraft?.email ?? '');
  const [city, setCity] = useState(registrationDraft?.city ?? '');
  const [password, setPassword] = useState(registrationDraft?.password ?? '');
  const [confirmPassword, setConfirmPassword] = useState(
    registrationDraft?.password ?? '',
  );
  const [termsAccepted, setTermsAccepted] = useState(
    registrationDraft?.acceptedTerms ?? false,
  );
  const [citiesOpen, setCitiesOpen] = useState(false);
  const [errorField, setErrorField] = useState<RegisterField | null>(null);
  const [feedbackKey, setFeedbackKey] =
    useState<RegisterValidationKey | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const feedback = feedbackKey ? validationMessages[feedbackKey] : '';
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const clearFeedback = () => {
    setErrorField(null);
    setFeedbackKey(null);
  };

  useEffect(() => {
    const errorKey = Array.isArray(serverError) ? serverError[0] : serverError;
    if (!errorKey) return;

    const errors: Record<
      string,
      { field: RegisterField; message: RegisterValidationKey }
    > = {
      name: {
        field: 'name',
        message: 'serverName',
      },
      phone: {
        field: 'phone',
        message: 'serverPhone',
      },
      email: {
        field: 'email',
        message: 'duplicateEmail',
      },
      city: {
        field: 'city',
        message: 'serverCity',
      },
      password: {
        field: 'password',
        message: 'serverPassword',
      },
      contact: {
        field: 'contact',
        message: 'duplicateContact',
      },
    };
    const error = errors[errorKey];
    if (error) {
      setErrorField(error.field);
      setFeedbackKey(error.message);
    }
    router.setParams({ serverError: undefined });
  }, [serverError]);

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
      setFeedbackKey('nameInvalid');
      return;
    }

    const normalizedPhone = normalizeRegistrationPhone(phone);
    if (!normalizedPhone) {
      setErrorField('phone');
      setFeedbackKey('phoneInvalid');
      return;
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      setErrorField('email');
      setFeedbackKey('emailRequired');
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setErrorField('email');
      setFeedbackKey('emailInvalid');
      return;
    }

    if (city.trim().length < 2 || city.trim().length > 120) {
      setErrorField('city');
      setFeedbackKey('cityRequired');
      setCitiesOpen(true);
      return;
    }

    if (!password.trim()) {
      setErrorField('password');
      setFeedbackKey('passwordRequired');
      return;
    }

    if (password.length < 8) {
      setErrorField('password');
      setFeedbackKey('passwordMin');
      return;
    }

    if (password.length > 128) {
      setErrorField('password');
      setFeedbackKey('passwordMax');
      return;
    }

    if (!confirmPassword) {
      setErrorField('confirmPassword');
      setFeedbackKey('confirmationRequired');
      return;
    }

    if (confirmPassword !== password) {
      setErrorField('confirmPassword');
      setFeedbackKey('passwordMismatch');
      return;
    }

    if (!termsAccepted) {
      setErrorField('terms');
      setFeedbackKey('termsRequired');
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
  const selectedCity = syrianCities.find(
    (item) => item.ar === city || item.en === city,
  );
  const selectedCityLabel = selectedCity
    ? isArabic
      ? selectedCity.ar
      : selectedCity.en
    : '';
  const cityAccessibilityLabel = selectedCityLabel
    ? `${copy.cityAccessibilityPrefix}: ${selectedCityLabel}`
    : copy.selectCity;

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
              {copy.step}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.backToLogin}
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
              {copy.title}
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
              {copy.subtitle}
            </Text>

            <View style={styles.fields}>
              <Text style={[styles.label, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: direction }]}>
                {copy.fullName}
              </Text>
              <TextInput
                accessibilityLabel={copy.fullName}
                autoCapitalize="words"
                autoCorrect={false}
                onChangeText={(value) => {
                  setFullName(value);
                  clearFeedback();
                }}
                onSubmitEditing={() => phoneInputRef.current?.focus()}
                returnKeyType="next"
                maxLength={160}
                placeholder={copy.fullNamePlaceholder}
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

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: direction }]}>
                {copy.phone}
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
                  accessibilityLabel={copy.phone}
                  autoCapitalize="none"
                  keyboardType="phone-pad"
                  maxLength={24}
                  onChangeText={(value) => {
                    setPhone(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={() => emailInputRef.current?.focus()}
                  placeholder={copy.phonePlaceholder}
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

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: direction }]}>
                {copy.email}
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
                  accessibilityLabel={copy.email}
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
                  placeholder={copy.emailPlaceholder}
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

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: direction }]}>
                {copy.city}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: citiesOpen }}
                accessibilityLabel={cityAccessibilityLabel}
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
                      color: selectedCityLabel
                        ? colors.foreground
                        : colors.mutedForeground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                >
                  {selectedCityLabel || copy.selectCity}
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
                    const selected = city === item.ar || city === item.en;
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

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: direction }]}>
                {copy.password}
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
                  accessibilityLabel={copy.password}
                  autoCapitalize="none"
                  maxLength={128}
                  onChangeText={(value) => {
                    setPassword(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                  placeholder={copy.passwordPlaceholder}
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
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
                    passwordVisible ? copy.hidePassword : copy.showPassword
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
                {copy.passwordHint}
              </Text>
              {fieldError('password')}

              <Text style={[styles.label, styles.followingLabel, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left', writingDirection: direction }]}>
                {copy.confirmPassword}
              </Text>
              <View
                style={[
                  styles.iconInput,
                  fieldShell('confirmPassword'),
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <MaterialCommunityIcons
                  name="lock-check-outline"
                  size={19}
                  color={colors.foreground}
                />
                <TextInput
                  accessibilityLabel={copy.confirmPassword}
                  autoCapitalize="none"
                  maxLength={128}
                  onChangeText={(value) => {
                    setConfirmPassword(value);
                    clearFeedback();
                  }}
                  onSubmitEditing={continueToAccountType}
                  placeholder={copy.confirmPasswordPlaceholder}
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="done"
                  ref={confirmPasswordInputRef}
                  secureTextEntry={!confirmPasswordVisible}
                  style={[
                    styles.textInput,
                    styles.iconTextInput,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="register-confirm-password-input"
                  textContentType="newPassword"
                  value={confirmPassword}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    confirmPasswordVisible
                      ? copy.hidePassword
                      : copy.showPassword
                  }
                  onPress={() =>
                    setConfirmPasswordVisible((visible) => !visible)
                  }
                  style={styles.visibilityButton}
                  testID="register-confirm-password-visibility"
                >
                  <MaterialCommunityIcons
                    name={
                      confirmPasswordVisible
                        ? 'eye-off-outline'
                        : 'eye-outline'
                    }
                    size={19}
                    color={colors.mutedForeground}
                  />
                </Pressable>
              </View>
              {fieldError('confirmPassword')}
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
                {copy.terms}
              </Text>
              <MaterialCommunityIcons
                name={termsAccepted ? 'checkbox-marked' : 'checkbox-blank-outline'}
                size={18}
                color={termsAccepted ? colors.primary : colors.mutedForeground}
              />
            </Pressable>
            <Pressable
              accessibilityRole="link"
              hitSlop={8}
              onPress={() => router.push({ pathname: '/account', params: { section: 'privacy', lang: locale } } as never)}
              testID="register-read-terms"
            >
              <Text style={[styles.termsText, { color: colors.primary, textDecorationLine: 'underline', writingDirection: direction }]}>
                {isArabic ? 'اقرأ الشروط والخصوصية' : 'Read the terms and privacy policy'}
              </Text>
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
                  {copy.continue}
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
            {copy.loginPrompt}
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
              {copy.signIn}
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
    paddingVertical: 22,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.055,
    shadowRadius: 16,
    elevation: 2,
  },
  title: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 24,
    lineHeight: 31,
  },
  subtitle: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 1,
  },
  fields: {
    marginTop: 20,
  },
  label: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
    lineHeight: 18,
  },
  followingLabel: {
    marginTop: 15,
  },
  textInput: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
  },
  plainInput: {
    marginTop: 4,
    minHeight: 49,
  },
  iconInput: {
    minHeight: 49,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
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
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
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
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
  },
  termsRow: {
    alignItems: 'center',
    gap: 7,
    marginTop: 13,
  },
  termsText: {
    flex: 1,
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 16,
  },
  feedback: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 10,
  },
  inlineError: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
    textAlign: 'left',
  },
  passwordHint: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  visibilityButton: {
    width: 28,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueButton: {
    minHeight: 49,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    paddingHorizontal: 10,
  },
  continueContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  continueText: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 15,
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
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
  },
  loginLink: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});

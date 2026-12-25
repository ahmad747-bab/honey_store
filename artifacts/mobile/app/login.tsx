import { useState } from 'react';
import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import {
  Platform,
  Pressable,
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
import { useSignedInGoesHome } from '@/hooks/useSignedInGoesHome';
import { useLoginUser, type SessionResult } from '@workspace/api-client-react';
import { QuickLoginButton } from '@/components/account/QuickLoginButton';
import { offerQuickLogin } from '@/lib/offerQuickLogin';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { useAuth } from '@/providers/AuthProvider';
import { WebAwareForm } from '@/components/WebAwareForm';

export default function LoginScreen() {
  const { lang, returnTo, orderId: orderIdParam } = useLocalSearchParams<{
    lang?: string;
    returnTo?: string;
    orderId?: string | string[];
  }>();
  const orderId = Array.isArray(orderIdParam) ? orderIdParam[0] : orderIdParam;
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const { saveSession, clearAuthFlow } = useAuth();
  useSignedInGoesHome(!returnTo);
  const loginMutation = useLoginUser();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(Math.max(width * 0.74, 280), 420, width - 40);
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [feedback, setFeedback] = useState('');
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const navigateTo = (pathname: '/register' | '/forgot-password') => {
    router.push({
      pathname,
      params: { lang: isArabic ? 'ar' : 'en' },
    });
  };

  const openSession = async (result: SessionResult) => {
    await saveSession(result.session.accessToken);
    clearAuthFlow();
    router.replace({
      pathname:
        returnTo === 'account'
          ? '/account'
        : returnTo === 'order-confirmation' && orderId
          ? '/order-confirmation'
          : returnTo === 'order-tracking' && orderId
            ? '/order-tracking'
          : returnTo === 'payment-success' && orderId
            ? '/payment-success'
          : returnTo === 'checkout'
          ? '/checkout'
          : returnTo === 'delivery-address'
            ? '/delivery-address'
          : returnTo === 'delivery-dashboard'
            ? '/delivery-dashboard'
          : returnTo === 'delivery-history'
            ? '/delivery-history'
          : returnTo === 'delivery-details' && orderId
            ? '/delivery-details'
          : returnTo === 'professional-registration'
            ? '/professional-registration'
          : returnTo === 'account-verification-status'
            ? '/account-verification-status'
          : returnTo === 'admin-professional-applications'
            ? '/admin-professional-applications'
          : returnTo === 'admin-product-families'
            ? '/admin-product-families'
          : returnTo === 'quotation-request'
            ? '/quotation-request'
          : returnTo === 'quotation-details'
            ? '/quotation-details'
            : result.user.accountType === 'admin'
              ? ('/admin' as '/home')
              : result.user.businessFileNeeded
                ? '/professional-registration'
              : '/home',
      params: {
        lang: isArabic ? 'ar' : 'en',
        ...(orderId &&
        (returnTo === 'order-confirmation' ||
          returnTo === 'order-tracking' ||
          returnTo === 'payment-success' ||
          returnTo === 'delivery-details')
          ? { orderId }
          : {}),
      },
    });
  };

  const showError = (error: unknown) =>
    setFeedback(
      getAuthErrorMessage(
        error,
        isArabic,
        isArabic ? 'تعذر تسجيل الدخول. حاول مجددًا.' : 'Sign in failed. Try again.',
      ),
    );

  const handleLogin = async () => {
    const trimmedContact = contact.trim();
    if (!trimmedContact || !password) {
      setFeedback(
        isArabic
          ? 'أدخل البريد الإلكتروني أو رقم الجوال وكلمة المرور.'
          : 'Enter your email or phone number and password.',
      );
      return;
    }

    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedContact);
    const validPhone = /^\+?[\d\s()-]{8,}$/.test(trimmedContact);
    if (!validEmail && !validPhone) {
      setFeedback(
        isArabic
          ? 'تحقق من صيغة البريد الإلكتروني أو رقم الجوال.'
          : 'Check the email address or phone number format.',
      );
      return;
    }

    try {
      const result = await loginMutation.mutateAsync({
        data: { identifier: trimmedContact, password },
      });
      await openSession(result);
      void offerQuickLogin(isArabic ? 'ar' : 'en');
    } catch (error) {
      showError(error);
    }
  };

  const handleGuest = () => {
    router.replace({
      pathname: '/home',
      params: { lang: isArabic ? 'ar' : 'en' },
    });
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
              flexDirection: isArabic ? 'row-reverse' : 'row',
              width: cardWidth,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isArabic ? 'العودة إلى الترحيب' : 'Back to welcome'}
            onPress={() =>
              router.replace({
                pathname: '/welcome',
                params: { lang: isArabic ? 'ar' : 'en' },
              })
            }
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="login-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleGuest}
            testID="login-guest"
          >
            <Text
              style={[
                styles.guestLabel,
                {
                  color: colors.foreground,
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic ? 'تصفح كضيف' : 'Browse as guest'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.centerArea}>
          <WebAwareForm
            onSubmit={handleLogin}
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
              {isArabic ? 'تسجيل الدخول' : 'Sign in'}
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
                ? 'أدخل بريدك الإلكتروني أو رقم جوالك للمتابعة'
                : 'Enter your email or phone number to continue'}
            </Text>

            <View style={styles.fields}>
              <Text
                style={[
                  styles.fieldLabel,
                  {
                    color: colors.foreground,
                    textAlign: isArabic ? 'right' : 'left',
                    writingDirection: direction,
                  },
                ]}
              >
                {isArabic ? 'البريد الإلكتروني أو رقم الجوال' : 'Email or phone number'}
              </Text>
              <View
                style={[
                  styles.inputShell,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    flexDirection: isArabic ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name="account-outline"
                  size={20}
                  color={colors.foreground}
                />
                <TextInput
                  accessibilityLabel={
                    isArabic ? 'البريد الإلكتروني أو رقم الجوال' : 'Email or phone number'
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onChangeText={(value) => {
                    setContact(value);
                    setFeedback('');
                  }}
                  onSubmitEditing={
                    Platform.OS === 'web' ? handleLogin : undefined
                  }
                  placeholder={
                    isArabic
                      ? '09XXXXXXXX أو name@domain.com'
                      : 'name@domain.com or 09XXXXXXXX'
                  }
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="login-contact-input"
                  textContentType="username"
                  value={contact}
                />
              </View>

              <View style={styles.passwordLabels}>
                <Pressable
                  accessibilityRole="link"
                  onPress={() => navigateTo('/forgot-password')}
                  testID="login-forgot-password"
                >
                  <Text
                    style={[
                      styles.forgotLabel,
                      {
                        color: colors.mutedForeground,
                        writingDirection: direction,
                      },
                    ]}
                  >
                    {isArabic ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                  </Text>
                </Pressable>
                <Text
                  style={[
                    styles.fieldLabel,
                    {
                      color: colors.foreground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {isArabic ? 'كلمة المرور' : 'Password'}
                </Text>
              </View>

              <View
                style={[
                  styles.inputShell,
                  {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    flexDirection: 'row',
                  },
                ]}
              >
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
                  testID="login-password-visibility"
                >
                  <MaterialCommunityIcons
                    name={passwordVisible ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.mutedForeground}
                  />
                </Pressable>
                <TextInput
                  accessibilityLabel={isArabic ? 'كلمة المرور' : 'Password'}
                  autoCapitalize="none"
                  onChangeText={(value) => {
                    setPassword(value);
                    setFeedback('');
                  }}
                  onSubmitEditing={handleLogin}
                  placeholder="••••••••"
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="done"
                  secureTextEntry={!passwordVisible}
                  style={[
                    styles.input,
                    styles.passwordInput,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="login-password-input"
                  textContentType="password"
                  value={password}
                />
                <MaterialCommunityIcons
                  name="lock-outline"
                  size={19}
                  color={colors.foreground}
                />
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={handleLogin}
                disabled={loginMutation.isPending}
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: primaryBackground,
                    opacity: pressed || loginMutation.isPending ? 0.7 : 1,
                },
              ]}
              testID="login-submit"
            >
              <Text
                style={[
                  styles.submitLabel,
                  { color: primaryForeground, writingDirection: direction },
                ]}
              >
                {loginMutation.isPending
                  ? isArabic
                    ? 'جارٍ تسجيل الدخول…'
                    : 'Signing in…'
                  : isArabic
                    ? 'تسجيل الدخول'
                    : 'Sign in'}
              </Text>
            </Pressable>
            <QuickLoginButton onError={showError} onSession={openSession} />

            {feedback ? (
              <Text
                accessibilityRole="alert"
                style={[
                  styles.feedback,
                  {
                    color: colors.link,
                    writingDirection: direction,
                  },
                ]}
              >
                {feedback}
              </Text>
            ) : null}
          </WebAwareForm>
        </View>

        <View
          style={[
            styles.registerRow,
            {
              width: cardWidth,
              flexDirection: isArabic ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Text
            style={[
              styles.registerPrompt,
              {
                color: colors.mutedForeground,
                writingDirection: direction,
              },
            ]}
          >
            {isArabic ? 'ليس لديك حساب بعد؟' : "Don't have an account?"}
          </Text>
          <Pressable
            accessibilityRole="link"
            onPress={() => navigateTo('/register')}
            testID="login-register"
          >
            <Text
              style={[
                styles.registerLink,
                {
                  color: colors.foreground,
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic ? 'إنشاء حساب جديد' : 'Create an account'}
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
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    paddingVertical: 8,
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
  fieldLabel: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 12,
    lineHeight: 18,
  },
  inputShell: {
    minHeight: 49,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    marginTop: 4,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    paddingVertical: 0,
  },
  passwordLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  forgotLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    textDecorationLine: 'underline',
  },
  passwordInput: {
    letterSpacing: 1,
  },
  visibilityButton: {
    width: 28,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitButton: {
    minHeight: 49,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  submitLabel: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 15,
  },
  feedback: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 10,
  },
  registerRow: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  registerPrompt: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
  },
  registerLink: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});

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
import { useRequestPasswordReset } from '@workspace/api-client-react';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { useAuth } from '@/providers/AuthProvider';

export default function ForgotPasswordScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const { setPendingVerification, setResetToken } = useAuth();
  const recoveryMutation = useRequestPasswordReset();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(Math.max(width * 0.74, 280), 420, width - 40);
  const [contact, setContact] = useState('');
  const [feedback, setFeedback] = useState('');
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  const backToLogin = () => {
    setPendingVerification(null);
    setResetToken(null);
    router.replace({
      pathname: '/login',
      params: { lang: isArabic ? 'ar' : 'en' },
    });
  };

  const submitContact = async () => {
    const normalizedContact = contact.trim();
    if (!normalizedContact) {
      setFeedback(
        isArabic
          ? 'أدخل رقم الجوال أو البريد الإلكتروني.'
          : 'Enter your phone number or email address.',
      );
      setFeedbackIsError(true);
      return;
    }

    const isEmail = normalizedContact.includes('@');
    const isValidEmail =
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedContact);
    const digitCount = normalizedContact.replace(/\D/g, '').length;
    const isValidPhone = !isEmail && digitCount >= 8 && digitCount <= 15;
    if (!isValidEmail && !isValidPhone) {
      setFeedback(
        isArabic
          ? 'تحقق من صيغة البريد الإلكتروني أو رقم الجوال.'
          : 'Check the email address or phone number format.',
      );
      setFeedbackIsError(true);
      return;
    }

    const channel = isEmail ? 'email' : 'phone';
    setFeedbackIsError(false);
    setFeedback('');
    try {
      const result = await recoveryMutation.mutateAsync({
        data: { contact: normalizedContact, channel },
      });
      setPendingVerification({
        contact: normalizedContact,
        channel,
        purpose: 'password_reset',
        delivery: result.verification,
      });
      setResetToken(null);
      if (result.verification?.deliveryMode === 'development') {
        setFeedback(
          isArabic
            ? `رمز التطوير: ${result.verification.developmentCode}. لم تُرسل رسالة فعلية.`
            : `Development code: ${result.verification.developmentCode}. No message was sent.`,
        );
      } else {
        setFeedback(
          isArabic
            ? 'إذا كان الحساب موجودًا، فتحقق من الرسالة التي أُرسلت إلى وسيلة الاتصال.'
            : 'If the account exists, check the message sent to that contact.',
        );
      }
      router.push({
        pathname: '/otp-verification',
        params: { contactType: channel, lang: isArabic ? 'ar' : 'en' },
      });
    } catch (error) {
      setFeedback(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic ? 'تعذر طلب رمز الاستعادة.' : 'Could not request a recovery code.',
        ),
      );
      setFeedbackIsError(true);
    }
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
        <View style={[styles.header, { width: cardWidth }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isArabic ? 'العودة إلى تسجيل الدخول' : 'Back to sign in'
            }
            onPress={backToLogin}
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="forgot-password-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
        </View>

        <View style={styles.centerArea}>
          <View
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
            <View
              style={[
                styles.iconTile,
                { backgroundColor: colors.secondary },
              ]}
            >
              <MaterialCommunityIcons
                name="lock-reset"
                size={28}
                color={colors.foreground}
              />
            </View>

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
              {isArabic ? 'استعادة كلمة المرور' : 'Reset your password'}
            </Text>
            <Text
              style={[
                styles.description,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic
                ? 'أدخل رقم الجوال أو البريد الإلكتروني المسجل لدينا وسنرسل لك رمز تحقق لإعادة تعيين كلمة المرور.'
                : 'Enter the phone number or email registered to your account to continue password recovery.'}
            </Text>

            <Text
              style={[
                styles.label,
                {
                  color: colors.foreground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic
                ? 'رقم الجوال أو البريد الإلكتروني'
                : 'Phone number or email'}
            </Text>
            <View
              style={[
                styles.inputShell,
                {
                  backgroundColor: colors.card,
                  borderColor: feedbackIsError
                    ? colors.destructive
                    : colors.border,
                  flexDirection: isArabic ? 'row-reverse' : 'row',
                },
              ]}
            >
              <TextInput
                accessibilityLabel={
                  isArabic
                    ? 'رقم الجوال أو البريد الإلكتروني'
                    : 'Phone number or email'
                }
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                onChangeText={(value) => {
                  setContact(value);
                  setFeedback('');
                  setFeedbackIsError(false);
                }}
                onSubmitEditing={submitContact}
                placeholder={
                  isArabic
                    ? 'name@domain.com أو 05XXXXXXXX'
                    : 'name@domain.com or 05XXXXXXXX'
                }
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="done"
                style={[
                  styles.input,
                  {
                    color: colors.foreground,
                    textAlign: isArabic ? 'right' : 'left',
                    writingDirection: direction,
                  },
                ]}
                testID="forgot-password-contact"
                textContentType="username"
                value={contact}
              />
              <MaterialCommunityIcons
                name="email-check-outline"
                size={20}
                color={colors.foreground}
              />
            </View>
            <Text
              style={[
                styles.helper,
                {
                  color: colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic
                ? 'يُرسل الرمز إلى وسيلة اتصال موثقة في حسابك.'
                : 'A code is sent only to a verified contact on your account.'}
            </Text>

            {feedback ? (
              <Text
                accessibilityRole="alert"
                style={[
                  styles.feedback,
                  {
                    color: feedbackIsError
                      ? colors.destructive
                      : colors.primary,
                    writingDirection: direction,
                  },
                ]}
              >
                {feedback}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={submitContact}
              disabled={recoveryMutation.isPending}
              style={({ pressed }) => [
                styles.submitButton,
                {
                  backgroundColor: primaryBackground,
                  opacity: pressed || recoveryMutation.isPending ? 0.72 : 1,
                },
              ]}
              testID="forgot-password-submit"
            >
              <View
                style={[
                  styles.submitContent,
                  { flexDirection: isArabic ? 'row-reverse' : 'row' },
                ]}
              >
                <Text
                  style={[
                    styles.submitLabel,
                    {
                      color: primaryForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {recoveryMutation.isPending
                    ? isArabic
                      ? 'جارٍ إرسال الطلب…'
                      : 'Submitting…'
                    : isArabic
                      ? 'إرسال رمز التحقق'
                      : 'Continue'}
                </Text>
                <MaterialCommunityIcons
                  name="send"
                  size={18}
                  color={primaryForeground}
                />
              </View>
            </Pressable>
          </View>
        </View>

        <Pressable
          accessibilityRole="link"
          onPress={backToLogin}
          style={[
            styles.footer,
            {
              width: cardWidth,
              paddingBottom: bottomInset > 34 ? 0 : 4,
            },
          ]}
          testID="forgot-password-login"
        >
          <Text
            style={[
              styles.footerLabel,
              {
                color: colors.foreground,
                writingDirection: direction,
              },
            ]}
          >
            {isArabic ? 'العودة إلى تسجيل الدخول' : 'Back to sign in'}
          </Text>
        </Pressable>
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
    alignItems: 'flex-end',
    justifyContent: 'center',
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
    paddingVertical: 20,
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
  iconTile: {
    width: 56,
    height: 56,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
    marginBottom: 19,
  },
  title: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 23,
    lineHeight: 31,
  },
  description: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 20,
    marginTop: 3,
    marginBottom: 20,
  },
  label: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
    lineHeight: 17,
  },
  inputShell: {
    minHeight: 49,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    marginTop: 5,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    paddingVertical: 0,
  },
  helper: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 6,
  },
  feedback: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },
  submitButton: {
    minHeight: 49,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  submitContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitLabel: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 14,
  },
  footer: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    textDecorationLine: 'underline',
  },
});

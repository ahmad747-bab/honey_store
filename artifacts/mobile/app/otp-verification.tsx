import { useEffect, useRef, useState } from 'react';
import { useAppPreferences, useAppColorScheme } from '@/providers/AppPreferencesProvider';
import {
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import {
  useResendVerification,
  useVerifyCode as useVerifyCodeMutation,
} from '@workspace/api-client-react';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { useAuth } from '@/providers/AuthProvider';

const OTP_LENGTH = 4;
const RESEND_DELAY_SECONDS = 45;

function normalizeDigits(value: string) {
  const westernDigits = value
    .replace(/[٠-٩]/g, (digit) =>
      String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)),
    )
    .replace(/[۰-۹]/g, (digit) =>
      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)),
    );
  return westernDigits.replace(/\D/g, '');
}

function maskContact(value: string, type: 'email' | 'phone') {
  if (type === 'email') {
    const [localPart = '', domain = ''] = value.split('@');
    if (!domain) return '••••••';
    return `${localPart.slice(0, 1)}${'•'.repeat(
      Math.max(3, localPart.length - 1),
    )}@${domain}`;
  }

  const digits = normalizeDigits(value);
  if (digits.length < 5) return '•• ••• ••••';
  const leadingPlus = value.trim().startsWith('+') ? '+' : '';
  return `${leadingPlus}${digits.slice(0, 2)}${'•'.repeat(
    Math.max(3, digits.length - 4),
  )}${digits.slice(-2)}`;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const remainingSeconds = (seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainingSeconds}`;
}

export default function OtpVerificationScreen() {
  const { lang, contactType } = useLocalSearchParams<{
    lang?: string;
    contactType?: string;
  }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const {
    pendingVerification,
    saveSession,
    clearAuthFlow,
    setPendingVerification,
    setResetToken,
  } = useAuth();
  const verifyMutation = useVerifyCodeMutation();
  const resendMutation = useResendVerification();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(Math.max(width * 0.68, 320), 420, width - 32);
  const boxSize = Math.max(50, Math.min(66, (cardWidth - 48 - 36) / 4));
  const resolvedContactType =
    pendingVerification?.channel ?? (contactType === 'email' ? 'email' : 'phone');
  const displayedContact = pendingVerification
    ? maskContact(pendingVerification.contact, pendingVerification.channel)
    : resolvedContactType === 'phone'
      ? '•• ••• ••••'
      : '••••••@••••.com';

  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [feedbackType, setFeedbackType] = useState<
    'error' | 'info' | 'success' | null
  >(null);
  const [secondsRemaining, setSecondsRemaining] = useState(
    RESEND_DELAY_SECONDS,
  );
  const inputRefs = useRef<Array<TextInputInstance | null>>([]);
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark
    ? colors.primaryForeground
    : colors.card;

  useEffect(() => {
    if (secondsRemaining === 0) return;
    const timer = setInterval(() => {
      setSecondsRemaining((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsRemaining]);

  const backToForgotPassword = () => {
    if (pendingVerification?.purpose === 'registration') {
      router.replace({
        pathname: '/login',
        params: { lang: isArabic ? 'ar' : 'en' },
      });
      return;
    }
    router.replace({
      pathname: '/forgot-password',
      params: { lang: isArabic ? 'ar' : 'en' },
    });
  };

  const updateDigit = (index: number, value: string) => {
    const cleaned = normalizeDigits(value);
    const nextDigits = [...digits];

    if (cleaned.length > 1) {
      const pastedDigits = cleaned.slice(0, OTP_LENGTH - index).split('');
      pastedDigits.forEach((digit, offset) => {
        nextDigits[index + offset] = digit;
      });
      setDigits(nextDigits);
      const nextIndex = Math.min(index + pastedDigits.length, OTP_LENGTH - 1);
      setFocusedIndex(nextIndex);
      inputRefs.current[nextIndex]?.focus();
      setFeedback('');
      setFeedbackType(null);
      return;
    }

    nextDigits[index] = cleaned.slice(-1);
    setDigits(nextDigits);
    setFeedback('');
    setFeedbackType(null);

    if (cleaned && index < OTP_LENGTH - 1) {
      setFocusedIndex(index + 1);
      inputRefs.current[index + 1]?.focus();
    }
  };

  const verifyCode = async () => {
    const code = digits.join('');
    if (code.length !== OTP_LENGTH) {
      setFeedback(
        isArabic
          ? 'أدخل الأرقام الأربعة لإكمال التحقق.'
          : 'Enter all four digits to continue.',
      );
      setFeedbackType('error');
      return;
    }

    if (!pendingVerification) {
      setFeedback(
        isArabic
          ? 'ابدأ طلب التسجيل أو الاستعادة للحصول على رمز تحقق.'
          : 'Start registration or password recovery to request a code.',
      );
      setFeedbackType('error');
      return;
    }

    try {
      const outcome = await verifyMutation.mutateAsync({
        data: {
          contact: pendingVerification.contact,
          channel: pendingVerification.channel,
          purpose: pendingVerification.purpose,
          code,
        },
      });
      if (outcome.purpose === 'registration' && outcome.session) {
        await saveSession(outcome.session.accessToken);
        clearAuthFlow();
        const isProfessional =
          outcome.user?.accountType === 'merchant' ||
          outcome.user?.accountType === 'pharmacist';
        router.replace({
          pathname: isProfessional ? '/professional-registration' : '/home',
          params: { lang: isArabic ? 'ar' : 'en' },
        });
        return;
      }
      if (outcome.purpose === 'password_reset' && outcome.resetToken) {
        setResetToken(outcome.resetToken);
        setPendingVerification(null);
        router.replace({
          pathname: '/reset-password',
          params: { lang: isArabic ? 'ar' : 'en' },
        });
      }
    } catch (error) {
      setFeedback(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic ? 'تعذر التحقق من الرمز.' : 'Could not verify the code.',
        ),
      );
      setFeedbackType('error');
    }
  };

  const resendCode = async () => {
    if (secondsRemaining > 0 || !pendingVerification) return;
    try {
      const result = await resendMutation.mutateAsync({
        data: {
          contact: pendingVerification.contact,
          channel: pendingVerification.channel,
          purpose: pendingVerification.purpose,
        },
      });
      setPendingVerification({
        ...pendingVerification,
        delivery: result.verification,
      });
      setSecondsRemaining(RESEND_DELAY_SECONDS);
      const developmentCode = result.verification?.developmentCode;
      setFeedback(
        developmentCode && __DEV__
          ? isArabic
            ? `رمز التطوير الجديد: ${developmentCode}. لم تُرسل رسالة فعلية.`
            : `New development code: ${developmentCode}. No message was sent.`
          : result.message,
      );
      setFeedbackType('info');
    } catch (error) {
      setFeedback(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic ? 'تعذر إعادة إرسال الرمز.' : 'Could not resend the code.',
        ),
      );
      setFeedbackType('error');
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
            paddingHorizontal: 16,
          },
        ]}
        bottomOffset={72}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.header,
            Platform.OS === 'web' && styles.webHeader,
            { width: cardWidth },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isArabic ? 'العودة إلى شاشة الاستعادة' : 'Back to recovery'
            }
            onPress={backToForgotPassword}
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="otp-back"
          >
            <MaterialCommunityIcons
              name={isArabic ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.foreground}
            />
          </Pressable>
        </View>

        <View
          style={[
            styles.centerArea,
            Platform.OS === 'web' && styles.webCenterArea,
          ]}
        >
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
                name="message-processing-outline"
                size={26}
                color={colors.foreground}
              />
            </View>

            <Text
              style={[
                styles.title,
                {
                  color: colors.foreground,
                  writingDirection: direction,
                },
              ]}
            >
              {isArabic ? 'التحقق من الرمز' : 'Verify the code'}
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
                ? `أدخل رمز التحقق المكوّن من 4 أرقام لـ\n${displayedContact}`
                : `Enter the 4-digit code for\n${displayedContact}`}
            </Text>
            {__DEV__ && pendingVerification?.delivery?.developmentCode ? (
              <Text
                style={[
                  styles.developmentCode,
                  {
                    color: colors.link,
                    writingDirection: direction,
                  },
                ]}
              >
                {isArabic
                  ? `رمز التطوير: ${pendingVerification.delivery.developmentCode} · لم تُرسل رسالة`
                  : `Development code: ${pendingVerification.delivery.developmentCode} · no message sent`}
              </Text>
            ) : null}

            <View
              accessibilityLabel={
                isArabic ? 'أربعة أرقام لرمز التحقق' : 'Four-digit verification code'
              }
              style={styles.codeRow}
              testID="otp-code-inputs"
            >
              {digits.map((digit, index) => (
                <TextInput
                  key={`otp-${index}`}
                  accessibilityLabel={
                    isArabic
                      ? `الخانة ${index + 1} من ${OTP_LENGTH}`
                      : `Digit ${index + 1} of ${OTP_LENGTH}`
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="number-pad"
                  maxLength={OTP_LENGTH}
                  onChangeText={(value) => updateDigit(index, value)}
                  onFocus={() => setFocusedIndex(index)}
                  onKeyPress={({ nativeEvent }) => {
                    if (
                      nativeEvent.key === 'Backspace' &&
                      !digits[index] &&
                      index > 0
                    ) {
                      const nextDigits = [...digits];
                      nextDigits[index - 1] = '';
                      setDigits(nextDigits);
                      setFocusedIndex(index - 1);
                      inputRefs.current[index - 1]?.focus();
                    }
                  }}
                  onSubmitEditing={verifyCode}
                  placeholder="•"
                  placeholderTextColor={colors.mutedForeground}
                  ref={(ref) => {
                    inputRefs.current[index] = ref;
                  }}
                  returnKeyType={index === OTP_LENGTH - 1 ? 'done' : 'next'}
                  selectionColor={colors.primary}
                  style={[
                    styles.digitInput,
                    {
                      width: boxSize,
                      height: 56,
                      color: colors.foreground,
                      backgroundColor: colors.card,
                      borderColor:
                        digit || focusedIndex === index
                          ? colors.primary
                          : colors.border,
                      writingDirection: 'ltr',
                    },
                  ]}
                  testID={`otp-digit-${index}`}
                  textAlign="center"
                  textContentType={index === 0 ? 'oneTimeCode' : 'none'}
                  value={digit}
                />
              ))}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: secondsRemaining > 0 }}
              disabled={secondsRemaining > 0 || resendMutation.isPending}
              onPress={resendCode}
              style={styles.resendButton}
              testID="otp-resend"
            >
              <Text
                style={[
                  styles.resendLabel,
                  {
                    color:
                      secondsRemaining > 0
                        ? colors.mutedForeground
                        : colors.primary,
                    writingDirection: direction,
                  },
                ]}
              >
                {secondsRemaining > 0
                    ? isArabic
                    ? `إعادة إرسال الرمز خلال ${formatTime(secondsRemaining)}`
                    : `Resend code in ${formatTime(secondsRemaining)}`
                  : isArabic
                    ? 'إعادة إرسال الرمز'
                    : 'Resend code'}
              </Text>
            </Pressable>

            {feedback ? (
              <Text
                accessibilityRole="alert"
                style={[
                  styles.feedback,
                  {
                    color:
                      feedbackType === 'error'
                        ? colors.destructive
                        : feedbackType === 'success'
                          ? colors.primary
                          : colors.mutedForeground,
                    writingDirection: direction,
                  },
                ]}
              >
                {feedback}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={verifyCode}
              disabled={verifyMutation.isPending}
              style={({ pressed }) => [
                styles.verifyButton,
                {
                  backgroundColor: primaryBackground,
                  opacity: pressed || verifyMutation.isPending ? 0.72 : 1,
                },
              ]}
              testID="otp-verify"
            >
              <View
                style={[
                  styles.verifyContent,
                ]}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={18}
                  color={primaryForeground}
                />
                <Text
                  style={[
                    styles.verifyLabel,
                    {
                      color: primaryForeground,
                      writingDirection: direction,
                    },
                  ]}
                >
                  {verifyMutation.isPending
                    ? isArabic
                      ? 'جارٍ التحقق…'
                      : 'Verifying…'
                    : isArabic
                      ? 'تأكيد الرمز'
                      : 'Verify code'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        <Pressable
          accessibilityRole="link"
          onPress={backToForgotPassword}
          style={[styles.footer, { width: cardWidth }]}
          testID="otp-edit-contact"
        >
          <Text
            style={[
              styles.footerLabel,
              {
                color: colors.mutedForeground,
                writingDirection: direction,
              },
            ]}
          >
            {pendingVerification?.purpose === 'registration'
              ? isArabic
                ? 'العودة إلى تسجيل الدخول'
                : 'Back to sign in'
              : isArabic
                ? 'تعديل رقم الجوال أو البريد'
                : 'Edit phone number or email'}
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
  webHeader: {
    marginTop: -40,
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
  webCenterArea: {
    transform: [{ translateY: -17 }],
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 22,
    alignItems: 'center',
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
    marginBottom: 20,
  },
  title: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 23,
    lineHeight: 31,
    textAlign: 'center',
  },
  description: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 21,
  },
  developmentCode: {
    fontFamily: 'Cairo_500Medium',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: -14,
    marginBottom: 12,
  },
  codeRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  digitInput: {
    borderWidth: 1,
    borderRadius: 12,
    fontFamily: 'Cairo_700Bold',
    fontSize: 22,
    padding: 0,
    textAlign: 'center',
  },
  resendButton: {
    alignSelf: 'center',
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingHorizontal: 4,
  },
  resendLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    textAlign: 'center',
  },
  feedback: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
    marginTop: 1,
    marginBottom: 5,
  },
  verifyButton: {
    width: '100%',
    minHeight: 49,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  verifyContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  verifyLabel: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 14,
  },
  footer: {
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  footerLabel: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 12,
  },
});

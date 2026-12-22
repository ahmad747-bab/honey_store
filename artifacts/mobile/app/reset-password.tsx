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
import { useCompletePasswordReset } from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { getAuthErrorMessage } from '@/lib/authErrorMessage';
import { useAuth } from '@/providers/AuthProvider';

export default function ResetPasswordScreen() {
  const { lang } = useLocalSearchParams<{ lang?: string }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const direction = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDark = useAppColorScheme() === 'dark';
  const { resetToken, setResetToken, setPendingVerification } = useAuth();
  const resetMutation = useCompletePasswordReset();
  const topInset = Platform.OS === 'web' ? 67 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const cardWidth = Math.min(Math.max(width * 0.74, 280), 420, width - 40);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [feedback, setFeedback] = useState('');
  const [success, setSuccess] = useState(false);
  const primaryBackground = isDark ? colors.primary : colors.foreground;
  const primaryForeground = isDark ? colors.primaryForeground : colors.card;

  const submit = async () => {
    if (!resetToken) {
      setFeedback(
        isArabic
          ? 'انتهت جلسة التحقق. اطلب إعادة تعيين كلمة المرور من جديد.'
          : 'Verification expired. Request a new password reset code.',
      );
      return;
    }
    if (password.length < 8) {
      setFeedback(
        isArabic
          ? 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'
          : 'Use a password with at least 8 characters.',
      );
      return;
    }
    if (password !== confirmation) {
      setFeedback(
        isArabic
          ? 'كلمتا المرور غير متطابقتين.'
          : 'The passwords do not match.',
      );
      return;
    }

    setFeedback('');
    try {
      await resetMutation.mutateAsync({
        data: { resetToken, password },
      });
      setResetToken(null);
      setPendingVerification(null);
      setSuccess(true);
    } catch (error) {
      setFeedback(
        getAuthErrorMessage(
          error,
          isArabic,
          isArabic
            ? 'تعذر تحديث كلمة المرور.'
            : 'Could not update the password.',
        ),
      );
    }
  };

  const goToLogin = () => {
    router.replace({
      pathname: '/login',
      params: { lang: isArabic ? 'ar' : 'en' },
    });
  };

  const goToRecovery = () => {
    router.replace({
      pathname: '/forgot-password',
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
        <View style={[styles.header, { width: cardWidth }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isArabic ? 'العودة إلى تسجيل الدخول' : 'Back to sign in'
            }
            onPress={goToLogin}
            style={[
              styles.backButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID="reset-password-back"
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
            <View style={[styles.iconTile, { backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons
                name={success ? 'check' : 'lock-reset'}
                size={27}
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
              {success
                ? isArabic
                  ? 'تم تحديث كلمة المرور'
                  : 'Password updated'
                : isArabic
                  ? 'إنشاء كلمة مرور جديدة'
                  : 'Create a new password'}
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
              {success
                ? isArabic
                  ? 'يمكنك الآن تسجيل الدخول باستخدام كلمة المرور الجديدة.'
                  : 'You can now sign in with your new password.'
                : isArabic
                  ? 'اختر كلمة مرور جديدة لا تقل عن 8 أحرف.'
                  : 'Choose a new password with at least 8 characters.'}
            </Text>

            {!success && resetToken ? (
              <>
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
                  {isArabic ? 'كلمة المرور الجديدة' : 'New password'}
                </Text>
                <TextInput
                  accessibilityLabel={
                    isArabic ? 'كلمة المرور الجديدة' : 'New password'
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={(value) => {
                    setPassword(value);
                    setFeedback('');
                  }}
                  placeholder={isArabic ? '8 أحرف على الأقل' : 'At least 8 characters'}
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="reset-password-input"
                  textContentType="newPassword"
                  value={password}
                />

                <Text
                  style={[
                    styles.label,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {isArabic ? 'تأكيد كلمة المرور' : 'Confirm password'}
                </Text>
                <TextInput
                  accessibilityLabel={
                    isArabic ? 'تأكيد كلمة المرور' : 'Confirm password'
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={(value) => {
                    setConfirmation(value);
                    setFeedback('');
                  }}
                  onSubmitEditing={submit}
                  placeholder="••••••••"
                  placeholderTextColor={colors.mutedForeground}
                  returnKeyType="done"
                  secureTextEntry
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      textAlign: isArabic ? 'right' : 'left',
                      writingDirection: direction,
                    },
                  ]}
                  testID="reset-password-confirm-input"
                  textContentType="newPassword"
                  value={confirmation}
                />
              </>
            ) : null}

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
              disabled={resetMutation.isPending}
              onPress={success || !resetToken ? (success ? goToLogin : goToRecovery) : submit}
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: primaryBackground,
                  opacity: pressed || resetMutation.isPending ? 0.72 : 1,
                },
              ]}
              testID="reset-password-submit"
            >
              <Text
                style={[
                  styles.buttonLabel,
                  {
                    color: primaryForeground,
                    writingDirection: direction,
                  },
                ]}
              >
                {resetMutation.isPending
                  ? isArabic
                    ? 'جارٍ التحديث…'
                    : 'Updating…'
                  : success
                    ? isArabic
                      ? 'العودة إلى تسجيل الدخول'
                      : 'Back to sign in'
                    : !resetToken
                      ? isArabic
                        ? 'طلب رمز جديد'
                        : 'Request a new code'
                      : isArabic
                        ? 'تحديث كلمة المرور'
                        : 'Update password'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  page: {
    flexGrow: 1,
    alignItems: 'center',
  },
  header: {
    minHeight: 42,
    alignItems: 'flex-start',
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 22,
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 24,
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
    marginBottom: 16,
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
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  input: {
    minHeight: 49,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    marginBottom: 14,
  },
  feedback: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  button: {
    minHeight: 49,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    paddingHorizontal: 14,
  },
  buttonLabel: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 14,
    textAlign: 'center',
  },
});

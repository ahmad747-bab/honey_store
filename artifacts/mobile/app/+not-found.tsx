import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

export default function NotFoundScreen() {
  const colors = useColors();
  const {
    lang,
    placeholder,
    accountType,
    approvalStatus,
    professionalAccess,
    licenseRequired,
    verification,
    contactType,
  } = useLocalSearchParams<{
    lang?: string;
    placeholder?: string;
    accountType?: string;
    approvalStatus?: string;
    professionalAccess?: string;
    licenseRequired?: string;
    verification?: string;
    contactType?: string;
  }>();
  const isArabic = useAppPreferences().locale === 'ar';
  const isRegisterPlaceholder = placeholder === 'register';
  const isForgotPasswordPlaceholder = placeholder === 'forgot-password';
  const isOtpPlaceholder = placeholder === 'otp-verification';
  const isPasswordResetPlaceholder = placeholder === 'password-reset';
  const isRegistrationContinuePlaceholder =
    placeholder === 'registration-continue';
  const isPlaceholder =
    isRegisterPlaceholder ||
    isForgotPasswordPlaceholder ||
    isOtpPlaceholder ||
    isPasswordResetPlaceholder ||
    isRegistrationContinuePlaceholder;
  const roleName = isArabic
    ? accountType === 'merchant'
      ? 'تاجر'
      : accountType === 'pharmacist'
        ? 'صيدلي'
        : 'عميل عادي'
    : accountType === 'merchant'
      ? 'Merchant'
      : accountType === 'pharmacist'
        ? 'Pharmacist'
        : 'Regular Customer';
  const isPendingApproval = approvalStatus === 'pending_admin_approval';
  const professionalAccessIsLocked =
    professionalAccess === 'locked_pending_approval';
  const registrationNotice = (() => {
    if (accountType === 'merchant') {
      return isArabic
        ? isPendingApproval && professionalAccessIsLocked
          ? 'الحساب بانتظار موافقة الإدارة. ستظل أسعار الجملة والميزات المهنية مقفلة حتى الموافقة.'
          : 'يتطلب حساب التاجر موافقة الإدارة قبل إتاحة الميزات المهنية.'
        : isPendingApproval && professionalAccessIsLocked
          ? 'This account is pending admin approval. Wholesale pricing and professional features remain locked until approval.'
          : 'Merchant features require admin approval before access.';
    }
    if (accountType === 'pharmacist') {
      const licenseNote =
        licenseRequired === 'true'
          ? isArabic
            ? ' والتحقق من الترخيص'
            : ' and license verification'
          : '';
      return isArabic
        ? `الحساب بانتظار موافقة الإدارة${licenseNote}. ستظل الميزات المهنية مقفلة حتى ذلك الحين.`
        : `This account is pending admin approval${licenseNote}. Professional features remain locked until then.`;
    }
    return isArabic
      ? 'تم تمرير اختيار حساب العميل العادي إلى الخطوة التالية.'
      : 'The regular customer selection was passed to the next step.';
  })();
  const title = isPlaceholder
    ? isArabic
      ? isRegistrationContinuePlaceholder
        ? 'الخطوة التالية للتسجيل ستتاح قريبًا'
        : isOtpPlaceholder
          ? 'التحقق برمز سيتاح قريبًا'
          : isPasswordResetPlaceholder
            ? 'تعيين كلمة المرور سيتاح قريبًا'
            : isRegisterPlaceholder
              ? 'إنشاء الحساب سيتاح قريبًا'
              : 'استعادة كلمة المرور ستتاح قريبًا'
      : isRegistrationContinuePlaceholder
        ? 'The next registration step is coming soon.'
        : isOtpPlaceholder
          ? 'Code verification will be available soon.'
          : isPasswordResetPlaceholder
            ? 'Password reset will be available soon.'
            : isRegisterPlaceholder
              ? 'Registration will be available soon.'
              : 'Password recovery will be available soon.'
    : isArabic
      ? 'هذه الشاشة غير موجودة.'
      : "This screen doesn't exist.";
  const description = isRegistrationContinuePlaceholder
    ? `${isArabic ? 'نوع الحساب المحدد:' : 'Selected account type:'} ${roleName}. ${registrationNotice}`
    : isOtpPlaceholder
      ? isArabic
        ? 'لم يتم إرسال أي رمز. استعادة كلمة المرور غير مفعّلة بعد.'
        : 'No code was sent. Password recovery is not enabled yet.'
      : isPasswordResetPlaceholder && verification === 'simulated'
        ? isArabic
          ? 'نجحت محاكاة الواجهة في التطوير فقط؛ لم يتم التحقق من هوية حقيقية. خطوة تعيين كلمة المرور غير متاحة بعد.'
          : 'The development-only UI simulation succeeded; no real identity was verified. The password reset step is not available yet.'
        : '';
  const returnLabel = isPlaceholder
    ? isArabic
      ? isRegistrationContinuePlaceholder
        ? 'العودة إلى اختيار نوع الحساب'
        : isOtpPlaceholder
          ? 'العودة إلى استعادة كلمة المرور'
          : isPasswordResetPlaceholder
            ? 'العودة إلى التحقق من الرمز'
            : 'العودة إلى تسجيل الدخول'
      : isRegistrationContinuePlaceholder
        ? 'Back to account type'
        : isOtpPlaceholder
          ? 'Back to password recovery'
          : isPasswordResetPlaceholder
            ? 'Back to code verification'
            : 'Back to sign in'
    : isArabic
      ? 'العودة إلى الرئيسية'
      : 'Go to home screen';

  return (
    <>
      <Stack.Screen options={{ title: isArabic ? 'هاني فلو' : 'HoneyFlow' }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text
          style={[
            styles.title,
            {
              color: colors.foreground,
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {title}
        </Text>
        {description ? (
          <Text
            style={[
              styles.description,
              {
                color: colors.mutedForeground,
                writingDirection: isArabic ? 'rtl' : 'ltr',
              },
            ]}
          >
            {description}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (isPlaceholder) {
              if (isRegistrationContinuePlaceholder) {
                router.replace({
                  pathname: '/account-type',
                  params: { lang: isArabic ? 'ar' : 'en' },
                });
                return;
              }
              if (isOtpPlaceholder) {
                router.replace({
                  pathname: '/forgot-password',
                  params: { lang: isArabic ? 'ar' : 'en' },
                });
                return;
              }
              if (isPasswordResetPlaceholder) {
                router.replace({
                  pathname: '/otp-verification',
                  params: {
                    lang: isArabic ? 'ar' : 'en',
                    contactType: contactType === 'email' ? 'email' : 'phone',
                  },
                });
                return;
              }
              router.replace({
                pathname: '/login',
                params: { lang: isArabic ? 'ar' : 'en' },
              });
              return;
            }
            router.replace('/');
          }}
          style={styles.link}
          testID="not-found-return"
        >
          <Text
            style={[
              styles.linkText,
              {
                color: colors.primary,
                writingDirection: isArabic ? 'rtl' : 'ltr',
              },
            ]}
          >
            {returnLabel}
          </Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  description: {
    maxWidth: 340,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 10,
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
  linkText: {
    fontSize: 14,
  },
});

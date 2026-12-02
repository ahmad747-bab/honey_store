import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

export default function NotFoundScreen() {
  const colors = useColors();
  const { lang, placeholder } = useLocalSearchParams<{
    lang?: string;
    placeholder?: string;
  }>();
  const isArabic = lang !== 'en';
  const isRegisterPlaceholder = placeholder === 'register';
  const isForgotPasswordPlaceholder = placeholder === 'forgot-password';
  const isAccountTypePlaceholder = placeholder === 'account-type';
  const isPlaceholder =
    isRegisterPlaceholder ||
    isForgotPasswordPlaceholder ||
    isAccountTypePlaceholder;
  const title = isPlaceholder
    ? isArabic
      ? isAccountTypePlaceholder
        ? 'اختيار نوع الحساب سيتاح قريبًا'
        : isRegisterPlaceholder
          ? 'إنشاء الحساب سيتاح قريبًا'
          : 'استعادة كلمة المرور ستتاح قريبًا'
      : isAccountTypePlaceholder
        ? 'Account type selection is coming soon.'
        : isRegisterPlaceholder
          ? 'Registration will be available soon.'
          : 'Password recovery will be available soon.'
    : isArabic
      ? 'هذه الشاشة غير موجودة.'
      : "This screen doesn't exist.";
  const description = isAccountTypePlaceholder
    ? isArabic
      ? 'ستتوفر خيارات العميل والتاجر والصيدلي ومندوب التوصيل لاحقًا. الحسابات المهنية تتطلب موافقة الإدارة.'
      : 'Customer, merchant, pharmacist, and delivery-agent options will be added later. Professional accounts require admin approval.'
    : '';
  const returnLabel = isPlaceholder
    ? isArabic
      ? isAccountTypePlaceholder
        ? 'العودة إلى التسجيل'
        : 'العودة إلى تسجيل الدخول'
      : isAccountTypePlaceholder
        ? 'Back to registration'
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
              if (isAccountTypePlaceholder) {
                router.replace({
                  pathname: '/register',
                  params: { lang: isArabic ? 'ar' : 'en' },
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

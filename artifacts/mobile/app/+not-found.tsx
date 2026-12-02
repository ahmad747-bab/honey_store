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
  const isPlaceholder = isRegisterPlaceholder || isForgotPasswordPlaceholder;
  const title = isPlaceholder
    ? isArabic
      ? isRegisterPlaceholder
        ? 'إنشاء الحساب سيتاح قريبًا'
        : 'استعادة كلمة المرور ستتاح قريبًا'
      : isRegisterPlaceholder
        ? 'Registration will be available soon.'
        : 'Password recovery will be available soon.'
    : isArabic
      ? 'هذه الشاشة غير موجودة.'
      : "This screen doesn't exist.";
  const returnLabel = isPlaceholder
    ? isArabic
      ? 'العودة إلى تسجيل الدخول'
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

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (isPlaceholder) {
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
  },
  link: {
    marginTop: 15,
    paddingVertical: 15,
  },
  linkText: {
    fontSize: 14,
  },
});

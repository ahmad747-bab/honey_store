import { Stack, router } from 'expo-router';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';

export default function NotFoundScreen() {
  const colors = useColors();
  const isArabic = useAppPreferences().locale === 'ar';
  const title = isArabic ? 'هذه الصفحة غير متاحة' : 'This page is unavailable';
  const returnLabel = isArabic ? 'العودة إلى المتجر' : 'Return to the store';

  return (
    <>
      <Stack.Screen options={{ title: isArabic ? 'عسل إسراء الملكي' : 'Esraa Royal Honey' }} />
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text
          accessibilityRole="header"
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
        <Text
          style={[
            styles.description,
            {
              color: colors.mutedForeground,
              writingDirection: isArabic ? 'rtl' : 'ltr',
            },
          ]}
        >
          {isArabic
            ? 'لم نتمكن من العثور على الصفحة المطلوبة. يمكنك متابعة تصفح المتجر.'
            : 'We could not find that page. You can continue browsing the store.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.replace({
              pathname: '/home',
              params: { lang: isArabic ? 'ar' : 'en' },
            })
          }
          style={styles.link}
          testID="not-found-return"
        >
          <Text
            style={[
              styles.linkText,
              {
                color: colors.link,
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
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
});

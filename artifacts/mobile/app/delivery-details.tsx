import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

export default function DeliveryDetailsPlaceholderScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { orderId } = useLocalSearchParams<{ orderId?: string | string[] }>();
  const resolvedOrderId = Array.isArray(orderId) ? orderId[0] : orderId;
  const validOrderId =
    typeof resolvedOrderId === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(resolvedOrderId);
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 8);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: topInset + 10, paddingBottom: bottomInset + 10 }]}>
      <View style={[styles.header, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-details-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {isArabic ? 'تفاصيل التوصيل' : 'Delivery details'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={[styles.placeholder, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconWrap, { backgroundColor: colors.secondary }]}>
          <MaterialCommunityIcons
            name={validOrderId ? 'package-variant-closed-check' : 'alert-circle-outline'}
            size={31}
            color={validOrderId ? colors.primary : colors.destructive}
          />
        </View>
        <Text style={[styles.title, { color: colors.foreground }]}>
          {validOrderId
            ? isArabic ? 'تفاصيل الطلب قيد الإعداد' : 'Order details are coming next'
            : isArabic ? 'تعذر تحديد الطلب' : 'Order could not be identified'}
        </Text>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>
          {validOrderId
            ? isArabic
              ? 'وصل معرّف الطلب إلى هذه الصفحة. ستجلب شاشة تفاصيل التوصيل الكاملة بياناته من الخادم عند تنفيذها.'
              : 'The order identifier reached this page. The complete delivery details screen will retrieve the order from the server when implemented.'
            : isArabic
              ? 'ارجع إلى الطلبات المسندة واختر طلبًا صالحًا.'
              : 'Return to assigned orders and choose a valid order.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace('/delivery-dashboard')}
          style={[styles.action, { backgroundColor: colors.foreground }]}
          testID="delivery-details-dashboard"
        >
          <Text style={[styles.actionText, { color: colors.card }]}>
            {isArabic ? 'العودة إلى الطلبات' : 'Back to orders'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 18 },
  header: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  backButton: {
    width: 40,
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontFamily: 'Cairo_700Bold', fontSize: 16 },
  headerSpacer: { width: 40, height: 40 },
  placeholder: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    marginTop: 26,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: 'Cairo_700Bold', fontSize: 16, textAlign: 'center' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 20, textAlign: 'center' },
  action: {
    minHeight: 44,
    borderRadius: 13,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  actionText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
});

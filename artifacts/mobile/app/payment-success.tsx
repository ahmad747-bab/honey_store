import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useCallback } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  formatSypAmount,
  getGetCartQueryKey,
  getGetOrderQueryKey,
  useGetOrder,
} from '@workspace/api-client-react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

const copy = {
  ar: {
    title: 'التحقق من الدفع الإلكتروني غير متاح',
    description:
      'لا توجد بوابة دفع إلكتروني موثقة في عسل إسراء الملكي حاليًا. لن نعرض تأكيدًا أو مرجع معاملة قبل أن يؤكد الخادم استلام الدفعة.',
    paidOrder:
      'حالة الطلب وحدها لا تثبت نجاح دفع إلكتروني. لا تتوفر تفاصيل معاملة موثقة لهذا الطلب.',
    failed: 'لم يؤكد الخادم نجاح الدفع. لا تعرض هذه الصفحة عملية الدفع على أنها ناجحة.',
    refunded: 'حالة هذا الطلب مستردة، وليست عملية دفع إلكتروني ناجحة.',
    unpaid: 'لم يؤكد الخادم استلام دفعة لهذا الطلب.',
    orderReference: 'مرجع الطلب',
    orderAmount: 'إجمالي الطلب',
    paymentMethod: 'طريقة الدفع',
    orderDate: 'تاريخ الطلب',
    order: 'عرض الطلب',
    home: 'العودة للرئيسية',
    loading: 'جارٍ التحقق من حالة الطلب',
    signIn: 'سجّل الدخول للتحقق من الطلب',
    signInNote: 'يلزم تسجيل الدخول لعرض بيانات الطلب.',
    login: 'تسجيل الدخول',
    missing: 'لم يتم العثور على رقم الطلب.',
    invalid: 'رقم الطلب غير صالح.',
    retry: 'إعادة المحاولة',
    error: 'تعذر التحقق من الطلب. تحقق من الاتصال وحاول مرة أخرى.',
    notFound: 'هذا الطلب غير موجود أو لا تملك صلاحية عرضه.',
  },
  en: {
    title: 'Electronic payment verification is unavailable',
    description:
      'Esraa Royal Honey does not currently have a verified electronic payment gateway. We will not show a success confirmation or transaction reference until the server confirms the payment.',
    paidOrder:
      'An order status alone does not verify an electronic payment. No verified transaction details are available for this order.',
    failed: 'The server has not confirmed a successful payment. This page will not present it as paid.',
    refunded: 'This order is marked refunded, not as a successful electronic payment.',
    unpaid: 'The server has not confirmed receipt of a payment for this order.',
    orderReference: 'Order reference',
    orderAmount: 'Order total',
    paymentMethod: 'Payment method',
    orderDate: 'Order date',
    order: 'View order',
    home: 'Back to home',
    loading: 'Verifying order status',
    signIn: 'Sign in to verify this order',
    signInNote: 'Sign in is required to view order information.',
    login: 'Sign in',
    missing: 'An order ID is missing.',
    invalid: 'This order ID is invalid.',
    retry: 'Try again',
    error: 'The order could not be verified. Check your connection and try again.',
    notFound: 'This order does not exist or you do not have access to it.',
  },
} as const;

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function isUuid(value?: string) {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      ),
  );
}

function formatDate(value: string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function PaymentSuccessScreen() {
  const params = useLocalSearchParams<{
    lang?: string;
    orderId?: string | string[];
  }>();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const text = copy[locale];
  const orderId = firstParam(params.orderId);
  const validOrderId = isUuid(orderId);
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const orderQuery = useGetOrder(orderId ?? '', {
    query: {
      enabled: Boolean(validOrderId && authenticated),
      retry: false,
    },
  });
  const order = orderQuery.data;
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset =
    Platform.OS === 'web' ? Math.max(insets.bottom, 34) : Math.max(insets.bottom, 8);

  const goHome = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
    if (orderId) {
      void queryClient.invalidateQueries({
        queryKey: getGetOrderQueryKey(orderId),
      });
    }
    router.replace({ pathname: '/home', params: { lang: locale } });
  }, [locale, orderId, queryClient]);

  const viewOrder = useCallback(() => {
    if (!orderId) {
      goHome();
      return;
    }
    router.replace({
      pathname: '/account',
      params: { lang: locale, orderId, section: 'order' },
    });
  }, [goHome, locale, orderId]);

  const signIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: {
        lang: locale,
        returnTo: 'payment-success',
        ...(orderId ? { orderId } : {}),
      },
    });
  }, [locale, orderId]);

  const errorCode =
    orderQuery.error &&
    typeof orderQuery.error === 'object' &&
    'data' in orderQuery.error &&
    orderQuery.error.data &&
    typeof orderQuery.error.data === 'object' &&
    'code' in orderQuery.error.data
      ? String(orderQuery.error.data.code)
      : null;

  const button = (label: string, onPress: () => void, testID: string, primary = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.button,
        primary
          ? { backgroundColor: colors.foreground }
          : { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
      ]}
      testID={testID}
    >
      <Text
        style={[
          styles.buttonText,
          { color: primary ? colors.card : colors.foreground, writingDirection: textDirection },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  const stateMessage =
    order?.paymentStatus === 'paid'
      ? text.paidOrder
      : order?.paymentStatus === 'failed'
        ? text.failed
        : order?.paymentStatus === 'refunded'
          ? text.refunded
          : text.unpaid;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {!isSessionReady || (authenticated && orderQuery.isLoading) ? (
        <View style={styles.centered} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            {text.loading}
          </Text>
        </View>
      ) : !authenticated ? (
        <View style={[styles.centered, { paddingTop: topInset, paddingBottom: bottomInset }]}>
          <View style={[styles.statusIcon, { borderColor: colors.primary, backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="account-lock-outline" size={34} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.foreground, writingDirection: textDirection }]}>
            {text.signIn}
          </Text>
          <Text style={[styles.description, { color: colors.mutedForeground, writingDirection: textDirection }]}>
            {text.signInNote}
          </Text>
          {button(text.login, signIn, 'payment-success-sign-in', true)}
        </View>
      ) : !orderId || !validOrderId ? (
        <View style={[styles.centered, { paddingTop: topInset, paddingBottom: bottomInset }]}>
          <View style={[styles.statusIcon, { borderColor: colors.primary, backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="shield-alert-outline" size={34} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.foreground, writingDirection: textDirection }]}>
            {!orderId ? text.missing : text.invalid}
          </Text>
          {button(text.home, goHome, 'payment-success-invalid-home', true)}
        </View>
      ) : orderQuery.isError || !order ? (
        <View style={[styles.centered, { paddingTop: topInset, paddingBottom: bottomInset }]}>
          <View style={[styles.statusIcon, { borderColor: colors.primary, backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="cloud-alert-outline" size={34} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.foreground, writingDirection: textDirection }]}>
            {errorCode === 'ORDER_NOT_FOUND' ? text.notFound : text.error}
          </Text>
          {errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
            ? button(text.login, signIn, 'payment-success-error-sign-in', true)
            : button(text.retry, () => void orderQuery.refetch(), 'payment-success-retry', true)}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingTop: topInset + 28, paddingBottom: bottomInset + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <View style={[styles.statusIcon, { borderColor: colors.primary, backgroundColor: colors.secondary }]}>
              <MaterialCommunityIcons name="shield-alert-outline" size={42} color={colors.primary} />
            </View>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.foreground, writingDirection: textDirection }]}
            >
              {text.title}
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {text.description}
            </Text>
          </View>

          <View style={[styles.notice, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <MaterialCommunityIcons name="information-outline" size={22} color={colors.primary} />
            <Text style={[styles.noticeText, { color: colors.foreground, writingDirection: textDirection }]}>
              {stateMessage}
            </Text>
          </View>

          <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <InfoRow label={text.orderAmount} value={formatSypAmount(order.totalSyp, locale)} colors={colors} />
            <InfoRow label={text.orderReference} value={`#${order.reference}`} colors={colors} />
            <InfoRow
              label={text.paymentMethod}
              value={isArabic ? order.paymentMethodNameAr : order.paymentMethodNameEn}
              colors={colors}
            />
            <InfoRow label={text.orderDate} value={formatDate(order.createdAt, locale)} colors={colors} last />
          </View>

          <View style={styles.actions}>
            {button(text.order, viewOrder, 'payment-success-view-order', true)}
            {button(text.home, goHome, 'payment-success-home')}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function InfoRow({
  label,
  value,
  colors,
  last = false,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useOnboardingColors>;
  last?: boolean;
}) {
  return (
    <View
      style={[
        styles.infoRow,
        { borderBottomColor: colors.border },
        last && styles.infoRowLast,
      ]}
    >
      <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 394,
    alignSelf: 'center',
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    gap: 22,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 16,
  },
  hero: { alignItems: 'center', gap: 12 },
  statusIcon: {
    width: 96,
    height: 96,
    borderWidth: 2,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4A2C1A',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  title: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 22,
    lineHeight: 34,
    textAlign: 'center',
  },
  description: {
    maxWidth: 340,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    lineHeight: 22,
    textAlign: 'center',
  },
  helper: { fontFamily: 'Cairo_400Regular', fontSize: 14, textAlign: 'center' },
  notice: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
  },
  noticeText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 13, lineHeight: 22 },
  infoCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: '#4A2C1A',
    shadowOpacity: 0.05,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  infoRow: {
    minHeight: 42,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  infoRowLast: { borderBottomWidth: 0 },
  infoLabel: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  infoValue: {
    flexShrink: 1,
    textAlign: 'left',
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 13,
  },
  actions: { gap: 10 },
  button: {
    width: '100%',
    minHeight: 50,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  buttonText: { fontFamily: 'Cairo_700Bold', fontSize: 14, textAlign: 'center' },
});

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
import {
  formatSypAmount,
  getGetCartQueryKey,
  getGetOrderQueryKey,
  useGetOrder,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PushCard } from '@/components/PushCard';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

const copy = {
  ar: {
    title: 'تم تأكيد طلبك بنجاح',
    description:
      'شكراً لاختيارك عسل إسراء الملكي. تم تسجيل طلبك وإرساله إلى فريق التجهيز، وسنوافيك بتحديثات التوصيل أولاً بأول.',
    cancelledDescription: 'تم إلغاء هذا الطلب، ولا يتوفر له موعد توصيل.',
    orderReference: 'رقم مرجع الطلب',
    orderDate: 'تاريخ الطلب',
    total: 'إجمالي الطلب',
    payment: 'طريقة الدفع',
    paymentStatus: 'حالة الدفع',
    paymentConfirmed: 'تأكيد استلام المبلغ',
    delivery: 'طريقة التوصيل',
    directDistance: 'المسافة المباشرة',
    directDistanceNote: 'خط مستقيم، لا مسافة الطريق',
    estimate: 'التسليم المتوقع',
    estimateDays: (min: number, max: number) =>
      min === max ? `خلال ${min} ${min === 1 ? 'يوم' : 'أيام'}` : `خلال ${min}–${max} أيام`,
    estimatePending: 'سيتم تحديد موعد التسليم عند تحديث حالة الطلب.',
    unpaid: 'غير مدفوع',
    paid: 'مدفوع',
    failed: 'تعذّر الدفع',
    refunded: 'مسترد',
    track: 'تتبع الطلب',
    home: 'العودة للرئيسية',
    loading: 'جارٍ تحميل تفاصيل الطلب',
    signIn: 'سجّل الدخول لعرض الطلب',
    signInNote: 'يلزم تسجيل الدخول للوصول إلى تفاصيل هذا الطلب.',
    login: 'تسجيل الدخول',
    missing: 'لم يتم العثور على رقم الطلب.',
    invalid: 'رقم الطلب غير صالح.',
    retry: 'إعادة المحاولة',
    error: 'تعذر تحميل الطلب. تحقق من الاتصال وحاول مرة أخرى.',
    notFound: 'هذا الطلب غير موجود أو لا تملك صلاحية عرضه.',
  },
  en: {
    title: 'Your order is confirmed',
    description:
      'Thank you for choosing Esraa Royal Honey. Your order has been recorded and sent to the preparation team. We will share delivery updates as they become available.',
    cancelledDescription: 'This order was cancelled, so it has no delivery estimate.',
    orderReference: 'Order reference',
    orderDate: 'Order date',
    total: 'Order total',
    payment: 'Payment method',
    paymentStatus: 'Payment status',
    paymentConfirmed: 'Payment receipt confirmed',
    delivery: 'Delivery method',
    directDistance: 'Direct-line distance',
    directDistanceNote: 'Straight line, not driving distance',
    estimate: 'Estimated delivery',
    estimateDays: (min: number, max: number) =>
      min === max ? `Within ${min} ${min === 1 ? 'day' : 'days'}` : `Within ${min}–${max} days`,
    estimatePending: 'A delivery date will be set after the order status is updated.',
    unpaid: 'Unpaid',
    paid: 'Paid',
    failed: 'Payment failed',
    refunded: 'Refunded',
    track: 'Track order',
    home: 'Back to home',
    loading: 'Loading order details',
    signIn: 'Sign in to view this order',
    signInNote: 'Sign in is required to access this order.',
    login: 'Sign in',
    missing: 'An order reference is missing.',
    invalid: 'This order reference is invalid.',
    retry: 'Try again',
    error: 'The order could not be loaded. Check your connection and try again.',
    notFound: 'This order does not exist or you do not have access to it.',
  },
} as const;

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function isValidOrderId(value?: string) {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));
}

function formatOrderDate(value: string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatOrderDateTime(value: string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function OrderConfirmationScreen() {
  const params = useLocalSearchParams<{ lang?: string; orderId?: string | string[] }>();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const text = copy[locale];
  const orderId = firstParam(params.orderId);
  const validOrderId = isValidOrderId(orderId);
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const orderQuery = useGetOrder(orderId ?? '', {
    query: { enabled: Boolean(validOrderId && authenticated), retry: false },
  });
  const order = orderQuery.data;
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? Math.max(insets.bottom, 34) : Math.max(insets.bottom, 8);

  const goHome = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
    if (orderId) {
      void queryClient.invalidateQueries({
        queryKey: getGetOrderQueryKey(orderId),
      });
    }
    router.replace({ pathname: '/home', params: { lang: locale } });
  }, [locale, orderId, queryClient]);

  const signIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: { lang: locale, returnTo: 'order-confirmation', ...(orderId ? { orderId } : {}) },
    });
  }, [locale, orderId]);

  const trackOrder = useCallback(() => {
    if (!orderId) return;
    router.push({ pathname: '/order-tracking', params: { orderId, lang: locale } });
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

  const stateButton = (
    label: string,
    onPress: () => void,
    testID: string,
  ) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.stateButton, { backgroundColor: colors.foreground }]}
      testID={testID}
    >
      <Text style={[styles.stateButtonText, { color: colors.card, writingDirection: textDirection }]}>
        {label}
      </Text>
    </Pressable>
  );

  const paymentStatusLabel =
    order?.paymentStatus === 'paid'
      ? text.paid
      : order?.paymentStatus === 'failed'
        ? text.failed
        : order?.paymentStatus === 'refunded'
          ? text.refunded
          : text.unpaid;
  const estimateMin = order?.deliveryEstimatedMinDays;
  const estimateMax = order?.deliveryEstimatedMaxDays;
  const hasValidEstimate =
    order?.status !== 'cancelled' &&
    Number.isInteger(estimateMin) &&
    Number.isInteger(estimateMax) &&
    Number(estimateMin) >= 1 &&
    Number(estimateMax) >= Number(estimateMin);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {!isSessionReady || (authenticated && orderQuery.isLoading) ? (
        <View style={styles.stateWrap} accessibilityRole="progressbar">
          <View style={[styles.loadingIcon, { backgroundColor: colors.secondary }]}>
            <ActivityIndicator color={colors.primary} size="small" />
          </View>
          <Text style={[styles.helperText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
            {text.loading}
          </Text>
          <View style={[styles.skeleton, { backgroundColor: colors.muted }]} />
          <View style={[styles.skeletonShort, { backgroundColor: colors.muted }]} />
        </View>
      ) : !authenticated ? (
        <View style={styles.stateWrap}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="account-lock-outline" size={26} color={colors.primary} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
            {text.signIn}
          </Text>
          <Text style={[styles.helperText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
            {text.signInNote}
          </Text>
          {stateButton(text.login, signIn, 'order-confirmation-sign-in')}
        </View>
      ) : !orderId ? (
        <View style={styles.stateWrap}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="alert-circle-outline" size={26} color={colors.primary} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
            {text.missing}
          </Text>
          {stateButton(text.home, goHome, 'order-confirmation-missing-home')}
        </View>
      ) : !validOrderId ? (
        <View style={styles.stateWrap}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="alert-circle-outline" size={26} color={colors.primary} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
            {text.invalid}
          </Text>
          {stateButton(text.home, goHome, 'order-confirmation-invalid-home')}
        </View>
      ) : orderQuery.isError || !order ? (
        <View style={styles.stateWrap}>
          <View style={[styles.stateIcon, { backgroundColor: colors.secondary }]}>
            <MaterialCommunityIcons name="cloud-alert-outline" size={26} color={colors.primary} />
          </View>
          <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
            {errorCode === 'ORDER_NOT_FOUND' ? text.notFound : text.error}
          </Text>
          {errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
            ? stateButton(text.login, signIn, 'order-confirmation-error-sign-in')
            : stateButton(text.retry, () => void orderQuery.refetch(), 'order-confirmation-retry')}
          <Pressable
            accessibilityRole="button"
            onPress={goHome}
            style={styles.stateHome}
            testID="order-confirmation-error-home"
          >
            <Text style={[styles.stateHomeText, { color: colors.mutedForeground }]}>
              {text.home}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 26 }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.hero, { paddingTop: topInset + 8 }]}>
            <View
              accessible
              accessibilityLabel={
                order.status === 'cancelled'
                  ? isArabic
                    ? 'تم إلغاء الطلب'
                    : 'Order cancelled'
                  : isArabic
                    ? 'تم التأكيد'
                    : 'Confirmed'
              }
              style={[
                styles.successBadge,
                {
                  backgroundColor:
                    order.status === 'cancelled' ? colors.muted : colors.success,
                  shadowColor:
                    order.status === 'cancelled'
                      ? colors.destructive
                      : colors.successForeground,
                },
              ]}
            >
              <View
                style={[
                  styles.successInner,
                  {
                    backgroundColor:
                      order.status === 'cancelled'
                        ? colors.destructive
                        : colors.successForeground,
                    borderColor: colors.background,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={order.status === 'cancelled' ? 'close' : 'check'}
                  size={42}
                  color={colors.card}
                />
              </View>
            </View>
            <Text
              accessibilityRole="header"
              style={[styles.successTitle, { color: colors.foreground, writingDirection: textDirection }]}
            >
              {order.status === 'cancelled'
                ? isArabic
                  ? 'تم إلغاء الطلب'
                  : 'Order cancelled'
                : isArabic
                  ? text.title
                  : 'Your order is confirmed'}
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground, writingDirection: textDirection }]}>
              {order.status === 'cancelled'
                ? text.cancelledDescription
                : text.description}
            </Text>
          </View>

          <View
            style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            accessibilityLabel={isArabic ? 'معلومات الطلب' : 'Order information'}
          >
            <View style={styles.infoGrid}>
              <InfoRow
                label={text.orderReference}
                value={order.reference}
                colors={colors}
                rowDirection={direction}
                direction={textDirection}
                separator
              />
              <InfoRow
                label={text.orderDate}
                value={formatOrderDate(order.createdAt, locale)}
                colors={colors}
                rowDirection={direction}
                direction={textDirection}
              />
              <InfoRow
                label={text.total}
                value={formatSypAmount(order.totalSyp, locale)}
                colors={colors}
                rowDirection={direction}
                direction={textDirection}
              />
              <InfoRow
                label={text.payment}
                value={isArabic ? order.paymentMethodNameAr : order.paymentMethodNameEn}
                subValue={`${text.paymentStatus}: ${paymentStatusLabel}${order.paymentConfirmedAt ? ` · ${text.paymentConfirmed}: ${formatOrderDateTime(order.paymentConfirmedAt, locale)}` : ''}`}
                colors={colors}
                rowDirection={direction}
                direction={textDirection}
              />
              <InfoRow
                label={text.delivery}
                value={isArabic ? order.deliveryMethodNameAr : order.deliveryMethodNameEn}
                colors={colors}
                rowDirection={direction}
                direction={textDirection}
              />
              {order.deliveryDistanceKm !== null ? (
                <InfoRow
                  label={text.directDistance}
                  value={`${order.deliveryDistanceKm.toFixed(3)} km`}
                  subValue={text.directDistanceNote}
                  colors={colors}
                  rowDirection={direction}
                  direction={textDirection}
                />
              ) : null}
            </View>
          </View>

          {order.status !== 'cancelled' ? (
            <View style={[styles.estimateCard, { backgroundColor: colors.secondary }]}>
              <View style={[styles.estimateIcon, { backgroundColor: colors.card }]}>
                <MaterialCommunityIcons name="calendar-clock-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.estimateCopy}>
                <Text style={[styles.estimateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                  {text.estimate}
                </Text>
                <Text style={[styles.estimateText, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                  {hasValidEstimate
                    ? text.estimateDays(Number(estimateMin), Number(estimateMax))
                    : text.estimatePending}
                </Text>
              </View>
            </View>
          ) : null}

          {order.status !== 'cancelled' ? (
            <PushCard reason={isArabic ? 'منخبرك أول ما يتجهّز طلبك ويطلع المندوب.' : 'Know when your order is ready and the courier leaves.'} />
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={text.track}
              onPress={trackOrder}
                style={[styles.trackButton, { backgroundColor: colors.foreground }]}
              testID="order-confirmation-track"
            >
              <Text style={[styles.trackButtonText, { color: colors.card, writingDirection: textDirection }]}>
                {text.track}
              </Text>
              <MaterialCommunityIcons
                name="crosshairs-gps"
                size={19}
                color={colors.card}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={text.home}
              onPress={goHome}
              style={[styles.homeButton, { borderColor: colors.border, backgroundColor: colors.card }]}
              testID="order-confirmation-home-footer"
            >
              <Text style={[styles.homeButtonText, { color: colors.foreground, writingDirection: textDirection }]}>
                {text.home}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

type ThemeColors = ReturnType<typeof useOnboardingColors>;

function InfoRow({
  label,
  value,
  subValue,
  colors,
  direction,
  rowDirection,
  separator = false,
}: {
  label: string;
  value: string;
  subValue?: string;
  colors: ThemeColors;
  direction: 'rtl' | 'ltr';
  rowDirection: 'row' | 'row-reverse';
  separator?: boolean;
}) {
  return (
    <View
      style={[
        styles.infoRow,
        { flexDirection: rowDirection, borderBottomColor: colors.border },
        separator && styles.infoRowSeparator,
      ]}
    >
      <Text style={[styles.infoLabel, { color: colors.mutedForeground, writingDirection: direction }]}>
        {label}
      </Text>
      <View style={styles.infoValueGroup}>
        <Text
          numberOfLines={2}
          style={[styles.infoValue, { color: colors.foreground, writingDirection: direction }]}
        >
          {value}
        </Text>
        {subValue ? (
          <Text
            numberOfLines={1}
            style={[styles.infoSubValue, { color: colors.mutedForeground, writingDirection: direction }]}
          >
            {subValue}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 394,
    alignSelf: 'center',
    paddingHorizontal: 22,
    gap: 18,
  },
  hero: { alignItems: 'center', paddingHorizontal: 7, paddingBottom: 2 },
  successBadge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  successInner: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontFamily: 'Cairo_700Bold', fontSize: 22, lineHeight: 34, textAlign: 'center' },
  description: {
    maxWidth: 330,
    marginTop: 5,
    fontFamily: 'Cairo_400Regular',
    fontSize: 13,
    lineHeight: 23,
    textAlign: 'center',
  },
  infoCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 21, paddingHorizontal: 16, paddingVertical: 6 },
  infoGrid: { gap: 0 },
  infoRow: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
  },
  infoRowSeparator: { borderBottomWidth: StyleSheet.hairlineWidth },
  infoLabel: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 18 },
  infoValueGroup: { flex: 1, alignItems: 'flex-start', gap: 1 },
  infoValue: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 19 },
  infoSubValue: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16 },
  estimateCard: { minHeight: 76, borderRadius: 17, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 11 },
  estimateIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  estimateCopy: { flex: 1, gap: 2 },
  estimateTitle: { fontFamily: 'Cairo_700Bold', fontSize: 12, lineHeight: 19 },
  estimateText: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  actions: { gap: 10, marginTop: 1 },
  trackButton: { minHeight: 53, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  trackButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  homeButton: { minHeight: 49, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  homeButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 13 },
  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 26, paddingBottom: 32 },
  stateIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 17, lineHeight: 27, textAlign: 'center' },
  helperText: { fontFamily: 'Cairo_400Regular', fontSize: 13, lineHeight: 22, textAlign: 'center' },
  stateButton: { minHeight: 49, minWidth: 185, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 6 },
  stateButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  stateHome: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 18 },
  stateHomeText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  loadingIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  skeleton: { width: '78%', height: 15, borderRadius: 8, marginTop: 14 },
  skeletonShort: { width: '48%', height: 12, borderRadius: 7 },
});

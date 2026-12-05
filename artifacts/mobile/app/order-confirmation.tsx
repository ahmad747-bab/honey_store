import { useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  getGetOrderQueryKey,
  useCancelOrder,
  useGetOrder,
} from '@workspace/api-client-react';
import { formatSypAmount } from '@workspace/api-client-react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

const copy = {
  ar: {
    title: 'تأكيد الطلب',
    success: 'تم تسجيل طلبك',
    pending: 'الطلب بانتظار التأكيد',
    cancelled: 'تم إلغاء الطلب',
    orderRef: 'رقم الطلب',
    total: 'الإجمالي النهائي',
    address: 'عنوان التوصيل',
    delivery: 'طريقة التوصيل',
    payment: 'طريقة الدفع',
    items: 'المنتجات',
    quantity: 'الكمية',
    unpaid: 'الدفع عند الاستلام — لم يتم تحصيل أي مبلغ إلكتروني.',
    signIn: 'سجّل الدخول لعرض الطلب',
    signInNote: 'يلزم تسجيل الدخول للوصول إلى تفاصيل هذا الطلب.',
    login: 'تسجيل الدخول',
    home: 'العودة إلى الرئيسية',
    cancel: 'إلغاء الطلب',
    cancelPrompt: 'هل تريد إلغاء الطلب وإعادة الكمية إلى المخزون؟',
    keep: 'الاحتفاظ بالطلب',
    cancelling: 'جارٍ الإلغاء',
    loading: 'جارٍ تحميل تفاصيل الطلب',
    missing: 'لم يتم العثور على رقم الطلب.',
    retry: 'إعادة المحاولة',
    error: 'تعذر تحميل الطلب. تحقق من الاتصال وحاول مرة أخرى.',
    notFound: 'هذا الطلب غير موجود أو لا تملك صلاحية عرضه.',
    cancelError: 'تعذر إلغاء الطلب.',
    priceUnavailable: 'السعر غير متاح',
  },
  en: {
    title: 'Order confirmation',
    success: 'Your order was submitted',
    pending: 'Order awaiting confirmation',
    cancelled: 'Order cancelled',
    orderRef: 'Order number',
    total: 'Final total',
    address: 'Delivery address',
    delivery: 'Delivery method',
    payment: 'Payment method',
    items: 'Items',
    quantity: 'Qty',
    unpaid: 'Cash on delivery — no online payment was collected.',
    signIn: 'Sign in to view this order',
    signInNote: 'Sign in is required to access this order.',
    login: 'Sign in',
    home: 'Back to home',
    cancel: 'Cancel order',
    cancelPrompt: 'Cancel this order and restore its reserved stock?',
    keep: 'Keep order',
    cancelling: 'Cancelling',
    loading: 'Loading order details',
    missing: 'An order reference is missing.',
    retry: 'Try again',
    error: 'The order could not be loaded. Check your connection and try again.',
    notFound: 'This order does not exist or you do not have access to it.',
    cancelError: 'The order could not be cancelled.',
    priceUnavailable: 'Price unavailable',
  },
} as const;

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default function OrderConfirmationScreen() {
  const params = useLocalSearchParams<{
    lang?: string;
    orderId?: string | string[];
  }>();
  const locale = params.lang === 'en' ? 'en' : 'ar';
  const isArabic = locale === 'ar';
  const text = copy[locale];
  const orderId = firstParam(params.orderId);
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const orderQuery = useGetOrder(orderId ?? '', {
    query: {
      enabled: Boolean(orderId && authenticated),
      retry: false,
    },
  });
  const cancelMutation = useCancelOrder();
  const order = orderQuery.data;
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const bottomInset =
    Platform.OS === 'web'
      ? Math.max(insets.bottom, 34)
      : Math.max(insets.bottom, 8);

  const goHome = useCallback(() => {
    router.replace({ pathname: '/home', params: { lang: locale } });
  }, [locale]);

  const signIn = useCallback(() => {
    router.push({
      pathname: '/login',
      params: {
        lang: locale,
        returnTo: 'order-confirmation',
        ...(orderId ? { orderId } : {}),
      },
    });
  }, [locale, orderId]);

  const cancelOrder = useCallback(() => {
    if (!orderId || !order) return;
    Alert.alert(text.cancel, text.cancelPrompt, [
      { text: text.keep, style: 'cancel' },
      {
        text: text.cancel,
        style: 'destructive',
        onPress: () => {
          void cancelMutation
            .mutateAsync({ orderId })
            .then(async () => {
              await queryClient.invalidateQueries({
                queryKey: getGetOrderQueryKey(orderId),
              });
            })
            .catch(() =>
              Alert.alert(text.cancel, text.cancelError),
            );
        },
      },
    ]);
  }, [cancelMutation, order, orderId, queryClient, text]);

  const errorCode =
    orderQuery.error &&
    typeof orderQuery.error === 'object' &&
    'data' in orderQuery.error &&
    orderQuery.error.data &&
    typeof orderQuery.error.data === 'object' &&
    'code' in orderQuery.error.data
      ? String(orderQuery.error.data.code)
      : null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop:
              Platform.OS === 'web'
                ? Math.max(insets.top, 67)
                : Math.max(insets.top, 8),
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityLabel={isArabic ? 'الرئيسية' : 'Home'}
          accessibilityRole="button"
          onPress={goHome}
          style={[
            styles.headerButton,
            { borderColor: colors.border, backgroundColor: colors.card },
          ]}
          testID="order-confirmation-home"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text
          accessibilityRole="header"
          style={[
            styles.headerTitle,
            { color: colors.foreground, writingDirection: textDirection },
          ]}
        >
          {text.title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {!isSessionReady || (authenticated && orderQuery.isLoading) ? (
        <View style={styles.stateWrap} accessibilityRole="progressbar">
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
            {text.loading}
          </Text>
        </View>
      ) : !authenticated ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons
            name="account-lock-outline"
            size={36}
            color={colors.primary}
          />
          <Text
            style={[
              styles.stateTitle,
              { color: colors.foreground, writingDirection: textDirection },
            ]}
          >
            {text.signIn}
          </Text>
          <Text
            style={[
              styles.helperText,
              { color: colors.mutedForeground, writingDirection: textDirection },
            ]}
          >
            {text.signInNote}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={signIn}
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
            testID="order-confirmation-sign-in"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {text.login}
            </Text>
          </Pressable>
        </View>
      ) : !orderId ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={36}
            color={colors.primary}
          />
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {text.missing}
          </Text>
        </View>
      ) : orderQuery.isError || !order ? (
        <View style={styles.stateWrap}>
          <MaterialCommunityIcons
            name="cloud-alert-outline"
            size={36}
            color={colors.primary}
          />
          <Text
            style={[
              styles.stateTitle,
              { color: colors.foreground, writingDirection: textDirection },
            ]}
          >
            {errorCode === 'ORDER_NOT_FOUND' ? text.notFound : text.error}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={
              errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
                ? signIn
                : () => void orderQuery.refetch()
            }
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
                ? text.login
                : text.retry}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={goHome}
            style={[styles.secondaryAction, { borderColor: colors.border }]}
          >
            <Text style={[styles.secondaryActionText, { color: colors.mutedForeground }]}>
              {text.home}
            </Text>
          </Pressable>
        </View>
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: bottomInset + 100 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.confirmedCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.confirmedIcon, { backgroundColor: colors.secondary }]}>
                <MaterialCommunityIcons
                  name={order.status === 'cancelled' ? 'close' : 'check'}
                  size={28}
                  color={colors.primary}
                />
              </View>
              <Text
                style={[
                  styles.confirmedTitle,
                  { color: colors.foreground, writingDirection: textDirection },
                ]}
              >
                {order.status === 'cancelled'
                  ? text.cancelled
                  : order.status === 'pending_confirmation'
                    ? text.pending
                    : text.success}
              </Text>
              <Text
                style={[
                  styles.orderReference,
                  { color: colors.mutedForeground, writingDirection: textDirection },
                ]}
              >
                {text.orderRef}: {order.reference}
              </Text>
              <Text style={[styles.totalValue, { color: colors.foreground }]}>
                {formatSypAmount(order.totalSyp, locale)}
              </Text>
              {order.paymentStatus === 'unpaid' ? (
                <Text
                  style={[
                    styles.helperText,
                    { color: colors.mutedForeground, textAlign: 'center' },
                  ]}
                >
                  {text.unpaid}
                </Text>
              ) : null}
            </View>

            <View
              style={[
                styles.detailCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.foreground, writingDirection: textDirection },
                ]}
              >
                {text.address}
              </Text>
              <Text
                style={[
                  styles.detailText,
                  { color: colors.foreground, writingDirection: textDirection },
                ]}
              >
                {order.address.recipientName} ·{' '}
                {isArabic ? order.address.cityAr : order.address.cityEn} —{' '}
                {order.address.area}، {order.address.street}
              </Text>
              <View style={[styles.detailRow, { flexDirection: direction }]}>
                <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>
                  {text.delivery}
                </Text>
                <Text
                  style={[
                    styles.detailText,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {isArabic ? order.deliveryMethodNameAr : order.deliveryMethodNameEn}
                </Text>
              </View>
              <View style={[styles.detailRow, { flexDirection: direction }]}>
                <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>
                  {text.payment}
                </Text>
                <Text
                  style={[
                    styles.detailText,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {isArabic ? order.paymentMethodNameAr : order.paymentMethodNameEn}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.detailCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.foreground, writingDirection: textDirection },
                ]}
              >
                {text.items}
              </Text>
              {order.items.map((item) => (
                <View
                  key={`${item.slug}-${item.productId ?? item.nameEn}`}
                  style={[styles.itemRow, { flexDirection: direction, borderBottomColor: colors.border }]}
                >
                  <View style={styles.itemCopy}>
                    <Text
                      style={[
                        styles.detailText,
                        { color: colors.foreground, writingDirection: textDirection },
                      ]}
                    >
                      {isArabic ? item.nameAr : item.nameEn}
                    </Text>
                    <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>
                      {text.quantity}: {item.quantity}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.itemPrice,
                      { color: colors.foreground, writingDirection: textDirection },
                    ]}
                  >
                    {item.lineTotalSyp
                      ? formatSypAmount(item.lineTotalSyp, locale)
                      : text.priceUnavailable}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                backgroundColor: colors.card,
                borderTopColor: colors.border,
                paddingBottom: bottomInset,
              },
            ]}
          >
            {order.status === 'pending_confirmation' &&
            order.paymentStatus === 'unpaid' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: cancelMutation.isPending }}
                disabled={cancelMutation.isPending}
                onPress={cancelOrder}
                style={[styles.secondaryAction, { borderColor: colors.border }]}
                testID="order-confirmation-cancel"
              >
                {cancelMutation.isPending ? (
                  <ActivityIndicator color={colors.mutedForeground} size="small" />
                ) : (
                  <Text style={[styles.secondaryActionText, { color: colors.mutedForeground }]}>
                    {text.cancel}
                  </Text>
                )}
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={goHome}
              style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
              testID="order-confirmation-home-footer"
            >
              <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                {text.home}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  header: {
    minHeight: 57,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingBottom: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 17 },
  content: { paddingHorizontal: 18, paddingTop: 18, gap: 13 },
  confirmedCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 9,
  },
  confirmedIcon: {
    width: 56,
    height: 56,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmedTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, textAlign: 'center' },
  orderReference: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  totalValue: { fontFamily: 'Inter_700Bold', fontSize: 20, marginTop: 3 },
  detailCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 14,
    gap: 10,
  },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, lineHeight: 20 },
  detailText: { fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  detailLabel: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 14 },
  detailRow: { minHeight: 28, alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  itemRow: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 7,
  },
  itemCopy: { flex: 1, gap: 3 },
  itemPrice: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  helperText: { fontFamily: 'Inter_400Regular', fontSize: 10, lineHeight: 15 },
  stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 24 },
  stateTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, textAlign: 'center', lineHeight: 21 },
  primaryButton: {
    minHeight: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  secondaryAction: {
    minHeight: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 8,
  },
});

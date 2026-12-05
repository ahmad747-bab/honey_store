import { useAppPreferences } from '@/providers/AppPreferencesProvider';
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
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getGetCartQueryKey,
  getGetOrderQueryKey,
  useCancelOrder,
  useGetOrder,
} from '@workspace/api-client-react';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAuth } from '@/providers/AuthProvider';

const copy = {
  ar: {
    title: 'تتبع الطلب',
    reference: 'رقم مرجع الطلب',
    latestStatus: 'آخر حالة مسجلة',
    status: {
      pending_confirmation: 'بانتظار تأكيد الطلب',
      fulfilled: 'مكتمل',
      cancelled: 'ملغي',
    },
    statusNote: 'تعرض هذه الصفحة آخر حالة محفوظة للطلب. لا تتوفر بيانات موقع مباشر حاليًا.',
    delivery: 'طريقة التوصيل',
    estimate: 'التسليم المتوقع',
    estimateRange: (min: number, max: number) =>
      min === max
        ? `خلال ${min} يوم${min === 1 ? '' : 'ًا'} تقريبًا`
        : `خلال ${min} إلى ${max} أيام تقريبًا`,
    noEstimate: 'سيتم تحديد موعد التسليم عند تحديث حالة الطلب.',
    cancelledEstimate: 'لا يوجد موعد توصيل لأن الطلب ملغي.',
    refresh: 'تحديث الحالة',
    home: 'العودة للرئيسية',
    backToOrder: 'تفاصيل الطلب',
    cancel: 'إلغاء الطلب',
    cancelPrompt: 'هل تريد إلغاء الطلب وإعادة الكمية إلى المخزون؟',
    keep: 'الاحتفاظ بالطلب',
    cancelError: 'تعذر إلغاء الطلب.',
    loading: 'جارٍ تحميل حالة الطلب',
    missing: 'لم يتم العثور على رقم الطلب.',
    invalid: 'رقم الطلب غير صالح.',
    error: 'تعذر تحميل حالة الطلب. تحقق من الاتصال وحاول مرة أخرى.',
    notFound: 'هذا الطلب غير موجود أو لا تملك صلاحية عرضه.',
    signIn: 'سجّل الدخول لعرض حالة الطلب',
    signInNote: 'يلزم تسجيل الدخول للوصول إلى هذا الطلب.',
    login: 'تسجيل الدخول',
    retry: 'إعادة المحاولة',
  },
  en: {
    title: 'Track order',
    reference: 'Order reference',
    latestStatus: 'Latest recorded status',
    status: {
      pending_confirmation: 'Awaiting order confirmation',
      fulfilled: 'Fulfilled',
      cancelled: 'Cancelled',
    },
    statusNote: 'This page shows the latest saved order status. Live location is not available.',
    delivery: 'Delivery method',
    estimate: 'Estimated delivery',
    estimateRange: (min: number, max: number) =>
      min === max ? `About ${min} day${min === 1 ? '' : 's'}` : `About ${min}–${max} days`,
    noEstimate: 'A delivery estimate will be set when the order status is updated.',
    cancelledEstimate: 'There is no delivery estimate because this order was cancelled.',
    refresh: 'Refresh status',
    home: 'Back to home',
    backToOrder: 'Order details',
    cancel: 'Cancel order',
    cancelPrompt: 'Cancel this order and restore its reserved stock?',
    keep: 'Keep order',
    cancelError: 'The order could not be cancelled.',
    loading: 'Loading order status',
    missing: 'An order reference is missing.',
    invalid: 'The order ID is invalid.',
    error: 'The order status could not be loaded. Check your connection and try again.',
    notFound: 'This order does not exist or you do not have access to it.',
    signIn: 'Sign in to view order status',
    signInNote: 'Sign in is required to access this order.',
    login: 'Sign in',
    retry: 'Try again',
  },
} as const;

function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function isUuid(value: string | undefined): value is string {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      ),
  );
}

export default function OrderTrackingScreen() {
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
  const cancelMutation = useCancelOrder();
  const order = orderQuery.data;
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const bottomInset =
    Platform.OS === 'web'
      ? Math.max(insets.bottom, 34)
      : Math.max(insets.bottom, 8);
  const statusBarTop =
    Platform.OS === 'web'
      ? Math.max(insets.top, 67)
      : Math.max(insets.top, 8);

  const goHome = useCallback(() => {
    if (orderId) {
      void queryClient.invalidateQueries({
        queryKey: getGetOrderQueryKey(orderId),
      });
    }
    void queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() });
    router.replace({ pathname: '/home', params: { lang: locale } });
  }, [locale, orderId, queryClient]);

  const goToOrder = useCallback(() => {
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
        returnTo: 'order-tracking',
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
            .catch(() => Alert.alert(text.cancel, text.cancelError));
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

  const estimatedMin = order?.deliveryEstimatedMinDays;
  const estimatedMax = order?.deliveryEstimatedMaxDays;
  const hasEstimate =
    order?.status !== 'cancelled' &&
    typeof estimatedMin === 'number' &&
    typeof estimatedMax === 'number' &&
    estimatedMin >= 0 &&
    estimatedMax >= estimatedMin;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: statusBarTop,
            flexDirection: direction,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'العودة لتفاصيل الطلب' : 'Back to order details'}
          onPress={goToOrder}
          style={[
            styles.headerButton,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="order-tracking-back"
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
            size={38}
            color={colors.primary}
          />
          <Text style={[styles.stateTitle, { color: colors.foreground }]}>
            {text.signIn}
          </Text>
          <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
            {text.signInNote}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={signIn}
            style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
            testID="order-tracking-sign-in"
          >
            <Text style={[styles.primaryButtonText, { color: colors.card }]}>
              {text.login}
            </Text>
          </Pressable>
        </View>
      ) : !orderId ? (
        <StateMessage
          icon="alert-circle-outline"
          message={text.missing}
          colors={colors}
          direction={textDirection}
          onHome={goHome}
          homeLabel={text.home}
        />
      ) : !validOrderId ? (
        <StateMessage
          icon="alert-circle-outline"
          message={text.invalid}
          colors={colors}
          direction={textDirection}
          onHome={goHome}
          homeLabel={text.home}
        />
      ) : orderQuery.isError || !order ? (
        <StateMessage
          icon="cloud-alert-outline"
          message={errorCode === 'ORDER_NOT_FOUND' ? text.notFound : text.error}
          colors={colors}
          direction={textDirection}
          onRetry={
            errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
              ? signIn
              : () => void orderQuery.refetch()
          }
          retryLabel={
            errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
              ? text.login
              : text.retry
          }
          onHome={goHome}
          homeLabel={text.home}
        />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: bottomInset + 116 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                styles.referenceCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.label, { color: colors.mutedForeground }]}>
                {text.reference}
              </Text>
              <Text
                selectable
                style={[
                  styles.reference,
                  { color: colors.foreground, writingDirection: 'ltr' },
                ]}
              >
                {order.reference}
              </Text>
            </View>

            <View
              style={[
                styles.statusCard,
                { backgroundColor: colors.card, borderColor: colors.border, flexDirection: direction },
              ]}
            >
              <View
                style={[
                  styles.statusIcon,
                  {
                    backgroundColor:
                      order.status === 'cancelled'
                        ? colors.muted
                        : colors.success,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={
                    order.status === 'cancelled'
                      ? 'close'
                      : order.status === 'fulfilled'
                        ? 'check'
                        : 'clock-outline'
                  }
                  size={25}
                  color={
                    order.status === 'cancelled'
                      ? colors.destructive
                      : colors.successForeground
                  }
                />
              </View>
              <View style={styles.statusCopy}>
                <Text
                  style={[
                    styles.label,
                    { color: colors.mutedForeground, writingDirection: textDirection },
                  ]}
                >
                  {text.latestStatus}
                </Text>
                <Text
                  style={[
                    styles.statusTitle,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {text.status[order.status]}
                </Text>
                <Text
                  style={[
                    styles.helperText,
                    { color: colors.mutedForeground, writingDirection: textDirection },
                  ]}
                >
                  {text.statusNote}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.infoCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View style={[styles.infoRow, { flexDirection: direction }]}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>
                  {text.delivery}
                </Text>
                <Text
                  style={[
                    styles.value,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {isArabic ? order.deliveryMethodNameAr : order.deliveryMethodNameEn}
                </Text>
              </View>
              <View style={[styles.infoRow, { flexDirection: direction }]}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>
                  {text.estimate}
                </Text>
                <Text
                  style={[
                    styles.value,
                    { color: colors.foreground, writingDirection: textDirection },
                  ]}
                >
                  {order.status === 'cancelled'
                    ? text.cancelledEstimate
                    : hasEstimate
                    ? text.estimateRange(estimatedMin, estimatedMax)
                    : text.noEstimate}
                </Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => void orderQuery.refetch()}
              style={[
                styles.secondaryButton,
                { borderColor: colors.border, backgroundColor: colors.card },
              ]}
              testID="order-tracking-refresh"
            >
              {orderQuery.isFetching ? (
                <ActivityIndicator color={colors.primary} size="small" />
              ) : (
                <MaterialCommunityIcons
                  name="refresh"
                  size={18}
                  color={colors.primary}
                />
              )}
              <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
                {text.refresh}
              </Text>
            </Pressable>
          </ScrollView>

          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.background,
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
                style={[styles.cancelButton, { borderColor: colors.border }]}
                testID="order-tracking-cancel"
              >
                {cancelMutation.isPending ? (
                  <ActivityIndicator color={colors.mutedForeground} size="small" />
                ) : (
                  <Text style={[styles.cancelText, { color: colors.destructive }]}>
                    {text.cancel}
                  </Text>
                )}
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={goHome}
              style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
              testID="order-tracking-home"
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

function StateMessage({
  icon,
  message,
  colors,
  direction,
  onRetry,
  retryLabel,
  onHome,
  homeLabel,
}: {
  icon: 'alert-circle-outline' | 'cloud-alert-outline';
  message: string;
  colors: ReturnType<typeof useOnboardingColors>;
  direction: 'rtl' | 'ltr';
  onRetry?: () => void;
  retryLabel?: string;
  onHome?: () => void;
  homeLabel?: string;
}) {
  return (
    <View style={styles.stateWrap}>
      <MaterialCommunityIcons name={icon} size={38} color={colors.primary} />
      <Text
        style={[
          styles.stateTitle,
          { color: colors.foreground, writingDirection: direction },
        ]}
      >
        {message}
      </Text>
      {onRetry && retryLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
        >
          <Text style={[styles.primaryButtonText, { color: colors.card }]}>
            {retryLabel}
          </Text>
        </Pressable>
      ) : null}
      {onHome && homeLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onHome}
          style={[styles.secondaryButton, { borderColor: colors.border }]}
        >
          <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
            {homeLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, minHeight: '100%' },
  header: {
    minHeight: 57,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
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
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 17 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 18,
    gap: 14,
  },
  referenceCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 5,
  },
  reference: { fontFamily: 'Cairo_700Bold', fontSize: 15, textAlign: 'left' },
  statusCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusCopy: { flex: 1, gap: 4 },
  statusTitle: { fontFamily: 'Cairo_700Bold', fontSize: 16, lineHeight: 25 },
  infoCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  infoRow: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  value: {
    flex: 1,
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'left',
  },
  helperText: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  stateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 13,
    paddingHorizontal: 24,
  },
  stateTitle: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    width: '100%',
  },
  primaryButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  secondaryButton: {
    minHeight: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 16,
  },
  secondaryButtonText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
  cancelButton: {
    minHeight: 38,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 22,
    paddingTop: 12,
    gap: 9,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
});

import { useState } from 'react';
import { Alert, ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  formatSypAmount,
  getGetAdminPendingPaymentsQueryKey,
  useConfirmOrderPayment,
  useGetAccount,
  useGetAdminPendingPayments,
} from '@workspace/api-client-react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

function formatDate(value: string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return date.toLocaleString(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminPaymentConfirmationScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const t = (ar: string, en: string) => isArabic ? ar : en;
  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);
  const accountQuery = useGetAccount({ query: { enabled: authenticated, retry: false } });
  const isAdmin =
    accountQuery.data?.user.accountType === 'admin' &&
    accountQuery.data.user.status === 'active';
  const paymentsQuery = useGetAdminPendingPayments({
    query: { enabled: authenticated && isAdmin, retry: false },
  });
  const confirmMutation = useConfirmOrderPayment();
  const [workingOrderId, setWorkingOrderId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const confirm = async (orderId: string) => {
    setWorkingOrderId(orderId);
    setMessage(null);
    try {
      await confirmMutation.mutateAsync({ orderId });
      await queryClient.invalidateQueries({
        queryKey: getGetAdminPendingPaymentsQueryKey(),
      });
      setMessage(t('تم تسجيل تأكيد استلام المبلغ.', 'Payment receipt confirmation was recorded.'));
    } catch {
      setMessage(t('تعذر تأكيد الدفع. حدّث القائمة وتحقق من حالة الطلب.', 'Payment could not be confirmed. Refresh the list and check the order status.'));
    } finally {
      setWorkingOrderId(null);
    }
  };

  const requestConfirmation = (orderId: string) => {
    const title = t('تأكيد استلام المبلغ', 'Confirm payment receipt');
    const body = t(
      'لا تؤكد الدفع إلا بعد استلام المبلغ فعلياً.',
      'Confirm payment only after the money has actually been received.',
    );
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${body}`)) {
        void confirm(orderId);
      }
      return;
    }
    Alert.alert(title, body, [
      { text: t('إلغاء', 'Cancel'), style: 'cancel' },
      { text: t('تأكيد الاستلام', 'Confirm receipt'), onPress: () => void confirm(orderId) },
    ]);
  };

  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? Math.max(insets.bottom, 34) : insets.bottom;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border, paddingTop: topInset, flexDirection: direction }]}>
        <Pressable
          accessibilityLabel={t('رجوع', 'Back')}
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="admin-payment-confirmation-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} color={colors.foreground} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.headerTitle, { color: colors.foreground, writingDirection: textDirection }]}>
          {t('تأكيد المدفوعات', 'Payment confirmations')}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {!isSessionReady || accountQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : !authenticated || accountQuery.isError || !isAdmin ? (
        <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <MaterialCommunityIcons name="shield-lock-outline" size={26} color={colors.primary} />
          <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
            {t('صلاحية الإدارة مطلوبة', 'Administrator access required')}
          </Text>
          <Text style={[styles.body, { color: colors.mutedForeground, writingDirection: textDirection }]}>
            {t('تتطلب هذه الشاشة حساب مسؤول نشطاً.', 'This screen requires an active administrator account.')}
          </Text>
          {!authenticated ? (
            <Pressable onPress={() => router.push({ pathname: '/login', params: { lang: locale } } as never)} style={[styles.actionButton, { backgroundColor: colors.foreground }]}>
              <Text style={[styles.actionText, { color: colors.card }]}>{t('تسجيل الدخول', 'Sign in')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : paymentsQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.body, { color: colors.mutedForeground }]}>{t('جارٍ تحميل الطلبات غير المدفوعة.', 'Loading unpaid orders.')}</Text>
        </View>
      ) : paymentsQuery.isError ? (
        <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
            {t('تعذر تحميل الطلبات', 'Could not load orders')}
          </Text>
          <Pressable onPress={() => void paymentsQuery.refetch()} style={[styles.actionButton, { backgroundColor: colors.foreground }]}>
            <Text style={[styles.actionText, { color: colors.card }]}>{t('إعادة المحاولة', 'Try again')}</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomInset + 24 }]} showsVerticalScrollIndicator={false}>
          <View style={[styles.notice, { backgroundColor: colors.secondary, borderColor: colors.border, flexDirection: direction }]}>
            <MaterialCommunityIcons name="information-outline" size={20} color={colors.primary} />
            <Text style={[styles.body, { color: colors.foreground, writingDirection: textDirection, flex: 1 }]}>
              {t('يبقى الطلب غير مدفوع حتى تأكيد استلام المبلغ فعلياً من مسؤول مخوّل.', 'Orders stay unpaid until an authorized administrator confirms actual receipt.')}
            </Text>
          </View>
          {message ? (
            <Text accessibilityRole="alert" style={[styles.message, { color: colors.foreground, writingDirection: textDirection }]}>{message}</Text>
          ) : null}
          {paymentsQuery.data?.orders.length ? paymentsQuery.data.orders.map((order) => (
            <View key={order.id} style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`admin-pending-payment-${order.id}`}>
              <View style={[styles.orderHeading, { flexDirection: direction }]}>
                <Text style={[styles.reference, { color: colors.foreground }]}>{order.reference}</Text>
                <Text style={[styles.total, { color: colors.foreground }]}>{formatSypAmount(order.totalSyp, locale)}</Text>
              </View>
              <Text style={[styles.body, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {isArabic ? order.paymentMethodNameAr : order.paymentMethodNameEn}
              </Text>
              <Text style={[styles.meta, { color: colors.mutedForeground, writingDirection: textDirection }]}>
                {t('تاريخ الطلب', 'Order date')}: {formatDate(order.createdAt, locale)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: workingOrderId !== null, busy: workingOrderId === order.id }}
                disabled={workingOrderId !== null}
                onPress={() => requestConfirmation(order.id)}
                style={[styles.actionButton, { backgroundColor: colors.foreground, opacity: workingOrderId ? 0.6 : 1 }]}
                testID={`admin-confirm-payment-${order.id}`}
              >
                {workingOrderId === order.id ? <ActivityIndicator color={colors.card} /> : null}
                <Text style={[styles.actionText, { color: colors.card }]}>
                  {t('تأكيد استلام المبلغ', 'Confirm receipt')}
                </Text>
              </Pressable>
            </View>
          )) : (
            <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={28} color={colors.primary} />
              <Text style={[styles.stateTitle, { color: colors.foreground, writingDirection: textDirection }]}>
                {t('لا توجد مدفوعات معلّقة', 'No pending payments')}
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 70,
    paddingHorizontal: 20,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: { width: 40, height: 40, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'ElMessiri_700Bold', fontSize: 18 },
  headerSpacer: { width: 40, height: 40 },
  content: { paddingHorizontal: 20, paddingTop: 18, gap: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  stateCard: { margin: 20, minHeight: 170, padding: 20, borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 12 },
  notice: { padding: 14, borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, alignItems: 'center', gap: 10 },
  orderCard: { padding: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, gap: 10 },
  orderHeading: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  reference: { fontFamily: 'Cairo_700Bold', fontSize: 14 },
  total: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15, textAlign: 'center' },
  body: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19 },
  meta: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 17 },
  message: { paddingHorizontal: 12, fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 18 },
  actionButton: { minHeight: 44, paddingHorizontal: 16, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  actionText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
});

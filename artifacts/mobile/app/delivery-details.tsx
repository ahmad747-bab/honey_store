import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getGetDeliveryHistoryQueryKey,
  getListDeliveryAssignmentsQueryKey,
  formatSypAmount,
  useGetDeliveryAgentOrderDetails,
  useUpdateDeliveryAssignmentStatus,
  type DeliveryAgentOrderDetails,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FailedNotice, FailureForm } from '@/components/delivery/DeliveryFailure';
import { TrackingMap } from '@/components/tracking/TrackingMap';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { startSharing, stopSharing, useCourierSharing } from '@/lib/courier-sharing';
import type { DeliveryFailureKey } from '@/lib/delivery-failure';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

type DeliveryStage = 'out_for_delivery' | 'arrived' | 'delivered';

const stageCopy: Record<
  DeliveryAgentOrderDetails['status'],
  { ar: string; en: string }
> = {
  assigned: { ar: 'ناطرك بالمتجر', en: 'Waiting at the store' },
  preparing: { ar: 'ناطرك بالمتجر', en: 'Waiting at the store' },
  out_for_delivery: { ar: 'معك بالطريق', en: 'On the way' },
  arrived: { ar: 'وصلت عالعنوان', en: 'You arrived' },
  delivered: { ar: 'تسلّم للزبون', en: 'Delivered' },
  cancelled: { ar: 'تم إلغاء التوصيل', en: 'Delivery cancelled' },
};

const progressStages: Array<{
  status: DeliveryAgentOrderDetails['status'];
  icon: 'check-circle' | 'circle' | 'circle-outline';
}> = [
  { status: 'preparing', icon: 'circle' },
  { status: 'out_for_delivery', icon: 'circle-outline' },
  { status: 'arrived', icon: 'circle-outline' },
  { status: 'delivered', icon: 'circle-outline' },
];

function getErrorStatus(error: unknown) {
  return error && typeof error === 'object' && 'status' in error
    ? Number((error as { status?: unknown }).status)
    : null;
}

function formatDate(value: Date | string, locale: 'ar' | 'en') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return locale === 'ar' ? 'التاريخ غير متاح' : 'Date unavailable';
  }
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getProgressIndex(status: DeliveryAgentOrderDetails['status']) {
  if (status === 'cancelled') return -1;
  if (status === 'assigned') return 0;
  return progressStages.findIndex((step) => step.status === status);
}

function nextStage(status: DeliveryAgentOrderDetails['status']): DeliveryStage | null {
  switch (status) {
    case 'assigned':
    case 'preparing':
      return 'out_for_delivery';
    case 'out_for_delivery':
      return 'arrived';
    case 'arrived':
      return 'delivered';
    default:
      return null;
  }
}

function stageActionLabel(status: DeliveryAgentOrderDetails['status'], locale: 'ar' | 'en') {
  const labels: Partial<Record<DeliveryAgentOrderDetails['status'], { ar: string; en: string }>> = {
    assigned: { ar: 'استلمته وبلّشت التوصيل', en: 'I have it, start delivery' },
    preparing: { ar: 'استلمته وبلّشت التوصيل', en: 'I have it, start delivery' },
    out_for_delivery: { ar: 'وصلت عالعنوان', en: 'I arrived' },
    arrived: { ar: 'سلّمت الطلب', en: 'I delivered it' },
  };
  const label = labels[status];
  return label ? label[locale] : '';
}

function DeliveryStepList({
  data,
  locale,
}: {
  data: DeliveryAgentOrderDetails;
  locale: 'ar' | 'en';
}) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const currentIndex = getProgressIndex(data.status);
  const isCancelled = data.status === 'cancelled' || data.orderStatus === 'cancelled';

  return (
    <View style={styles.steps}>
      {progressStages.map((step, index) => {
        const complete = !isCancelled && index < currentIndex;
        const current = !isCancelled && index === currentIndex;
        const color = complete
          ? colors.successForeground
          : current
            ? colors.primary
            : colors.mutedForeground;
        const label = stageCopy[step.status][locale];
        return (
          <View
            key={step.status}
            style={[styles.stepRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}
            testID={`delivery-stage-${step.status}`}
          >
            <MaterialCommunityIcons
              name={complete ? 'check-circle' : current ? 'record-circle-outline' : 'circle-outline'}
              size={18}
              color={color}
            />
            <Text
              style={[
                styles.stepText,
                {
                  color: complete || current ? colors.foreground : colors.mutedForeground,
                  textAlign: isArabic ? 'right' : 'left',
                  fontFamily: current ? 'Cairo_700Bold' : 'Cairo_400Regular',
                },
              ]}
            >
              {`${index + 1}. ${label}`}
            </Text>
            {current ? (
              <View style={[styles.currentStepPill, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.currentStepText, { color: colors.secondaryForeground }]}>
                  {isArabic ? 'الحالة الحالية' : 'Current'}
                </Text>
              </View>
            ) : null}
          </View>
        );
      })}
      {isCancelled ? (
        <View style={[styles.cancelledNotice, { backgroundColor: colors.muted }]}>
          <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.destructive} />
          <Text style={[styles.cancelledText, { color: colors.destructive }]}>
            {isArabic ? 'هذا الطلب ملغى ولا يمكن متابعة التوصيل.' : 'This order was cancelled and cannot proceed.'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function ProductRow({
  item,
  locale,
}: {
  item: DeliveryAgentOrderDetails['items'][number];
  locale: 'ar' | 'en';
}) {
  const colors = useOnboardingColors();
  const name = locale === 'ar' ? item.nameAr : item.nameEn;
  const image = resolveCatalogImage(item.imageRef);
  return (
    <View style={[styles.productRow, { flexDirection: locale === 'ar' ? 'row-reverse' : 'row' }]}>
      <View style={[styles.productThumb, { backgroundColor: colors.muted, borderColor: colors.border }]}>
        {image ? (
          <Image source={image} resizeMode="cover" style={styles.productImage} accessibilityLabel={name} />
        ) : (
          <MaterialCommunityIcons name="image-outline" size={22} color={colors.mutedForeground} />
        )}
      </View>
      <View style={styles.productText}>
        <Text numberOfLines={2} style={[styles.productName, { color: colors.foreground, textAlign: locale === 'ar' ? 'right' : 'left' }]}>
          {name}
        </Text>
        <Text style={[styles.productMeta, { color: colors.mutedForeground, textAlign: locale === 'ar' ? 'right' : 'left' }]}>
          {locale === 'ar' ? `الكمية: ${item.quantity}` : `Quantity: ${item.quantity}`}
        </Text>
      </View>
      <Text style={[styles.quantity, { color: colors.foreground }]}>× {item.quantity}</Text>
    </View>
  );
}

export default function DeliveryDetailsScreen() {
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const { accessToken, isSessionReady, saveSession } = useAuth();
  const { orderId: orderIdParam } = useLocalSearchParams<{ orderId?: string | string[] }>();
  const orderId = Array.isArray(orderIdParam) ? orderIdParam[0] : orderIdParam;
  const validOrderId =
    typeof orderId === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId);
  const authenticated = isSessionReady && Boolean(accessToken);
  const [confirmDelivery, setConfirmDelivery] = useState(false);
  const [askingWhy, setAskingWhy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const detailsQuery = useGetDeliveryAgentOrderDetails(
    validOrderId ? orderId : '',
    { query: { enabled: authenticated && validOrderId, retry: false, refetchInterval: 15_000 } },
  );
  const statusMutation = useUpdateDeliveryAssignmentStatus();
  const sharing = useCourierSharing();
  const [startingShare, setStartingShare] = useState(false);
  const data = detailsQuery.data;
  const sharingHere = Boolean(data && sharing.assignmentId === data.assignmentId);
  const failed = data?.failed ?? null;
  const onTheRoad = !failed && (data?.status === 'out_for_delivery' || data?.status === 'arrived');

  // The app was closed and opened again on the way: continue without asking.
  const resumeId = data?.trackingActive && onTheRoad ? data.assignmentId : null;
  useEffect(() => {
    if (resumeId) void startSharing(resumeId, false);
  }, [resumeId]);

  const share = async (assignmentId: string) => {
    setStartingShare(true);
    await startSharing(assignmentId);
    setStartingShare(false);
    await detailsQuery.refetch();
  };
  const fullAddress = useMemo(() => {
    if (!data) return '';
    return [
      isArabic ? data.cityAr : data.cityEn,
      data.area,
      data.street,
      data.buildingApartment,
      data.addressDetails,
    ]
      .filter((part) => typeof part === 'string' && part.trim().length > 0)
      .join(isArabic ? '، ' : ', ');
  }, [data, isArabic]);
  const topInset = Platform.OS === 'web' ? Math.max(insets.top, 67) : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : Math.max(insets.bottom, 8);

  const openLogin = async () => {
    if (accessToken && getErrorStatus(detailsQuery.error) === 401) {
      await saveSession(null);
    }
    router.push({
      pathname: '/login',
      params: {
        lang: locale,
        returnTo: 'delivery-details',
        ...(validOrderId ? { orderId } : {}),
      },
    });
  };

  const openPhone = async () => {
    if (!data?.recipientPhone) return;
    try {
      await Linking.openURL(`tel:${data.recipientPhone}`);
    } catch {
      setActionError(
        isArabic ? 'تعذر فتح تطبيق الاتصال على هذا الجهاز.' : 'Could not open the phone app on this device.',
      );
    }
  };

  const openDirections = async () => {
    if (!data) return;
    const destination = data.destination
      ? `${data.destination.latitude},${data.destination.longitude}`
      : fullAddress;
    if (!destination) {
      setActionError(isArabic ? 'لا توجد بيانات كافية لتحديد الوجهة.' : 'There is not enough address data to locate the destination.');
      return;
    }
    try {
      await Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
      );
    } catch {
      setActionError(isArabic ? 'تعذر فتح تطبيق الخرائط.' : 'Could not open the maps app.');
    }
  };

  const updateStage = async (status: DeliveryStage) => {
    if (!data) return;
    const collected = Number(data.dueSyp) > 0 ? formatSypAmount(data.dueSyp, locale) : null;
    setActionError(null);
    setActionMessage(null);
    setConfirmDelivery(false);
    try {
      await statusMutation.mutateAsync({
        assignmentId: data.assignmentId,
        data: { status },
      });
      if (status === 'delivered') stopSharing();
      if (status === 'out_for_delivery') await share(data.assignmentId);
      await Promise.all([
        detailsQuery.refetch(),
        queryClient.invalidateQueries({ queryKey: getListDeliveryAssignmentsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetDeliveryHistoryQueryKey() }),
      ]);
      setActionMessage(
        status === 'delivered'
          ? isArabic
            ? collected ? `تم التسليم. صار معك ${collected} للمتجر.` : 'تم التسليم. يعطيك العافية.'
            : collected ? `Delivered. You now hold ${collected} for the store.` : 'Delivered. Thank you.'
          : status === 'arrived'
            ? isArabic ? 'خبّرنا الزبون إنك وصلت.' : 'We told the customer you arrived.'
            : isArabic ? 'خبّرنا الزبون إن طلبه بالطريق.' : 'We told the customer the order is on its way.',
      );
    } catch (error) {
      setActionError(
        getErrorStatus(error) === 409
          ? isArabic
            ? 'تغيرت حالة الطلب أو لم تعد تسمح بهذه الخطوة. حدّث البيانات للتحقق.'
            : 'The order state changed or no longer allows this step. Refresh to check.'
          : isArabic
            ? 'تعذر تحديث حالة التوصيل. أعد المحاولة.'
            : 'Could not update the delivery stage. Please retry.',
      );
      await detailsQuery.refetch();
    }
  };

  const reportFailure = async (reason: DeliveryFailureKey, note: string) => {
    if (!data) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await statusMutation.mutateAsync({ assignmentId: data.assignmentId, data: { status: 'failed', reason, note } });
      stopSharing();
      setAskingWhy(false);
    } catch (error) {
      setActionError(
        getErrorStatus(error) === 409
          ? isArabic ? 'الطلب تغيّر من المتجر قبل لحظة. شوف حالته هلأ.' : 'The store changed this order a moment ago. Check it now.'
          : isArabic ? 'ما وصل الخبر للمتجر. جرّب كمان مرة.' : 'The store was not told. Please try again.',
      );
    }
    await Promise.all([detailsQuery.refetch(), queryClient.invalidateQueries({ queryKey: getListDeliveryAssignmentsQueryKey() })]);
  };

  const next = data ? (failed ? 'out_for_delivery' : nextStage(data.status)) : null;
  // Paid by Sham Cash and not confirmed: it stays in the store until the admin answers.
  const held = Boolean(data?.awaitsPayment) && !failed && next === 'out_for_delivery';
  const isCancelled = data?.status === 'cancelled' || data?.orderStatus === 'cancelled';
  const isDelivered = data?.status === 'delivered';
  const destinationPoint = data?.destination ?? null;
  const agentLocation = data?.latestLocation
    ? {
        latitude: data.latestLocation.latitude,
        longitude: data.latestLocation.longitude,
        accuracy: data.latestLocation.accuracy,
        recordedAt: new Date(data.latestLocation.recordedAt).toISOString(),
        isStale: data.latestLocation.isStale,
      }
    : null;

  let pageContent;
  if (!validOrderId) {
    pageContent = (
      <StateCard
        icon="alert-circle-outline"
        title={isArabic ? 'تعذر تحديد الطلب' : 'Order could not be identified'}
        body={isArabic ? 'ارجع إلى لوحة المندوب واختر طلبًا صالحًا.' : 'Return to the delivery dashboard and choose a valid order.'}
      />
    );
  } else if (!isSessionReady) {
    pageContent = (
      <View style={styles.stateCard}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>
          {isArabic ? 'جارٍ التحقق من الجلسة…' : 'Checking session…'}
        </Text>
      </View>
    );
  } else if (!authenticated) {
    pageContent = (
      <StateCard
        icon="account-lock-outline"
        title={isArabic ? 'تسجيل الدخول مطلوب' : 'Sign-in required'}
        body={isArabic ? 'سجّل الدخول بحساب مندوب نشط للوصول إلى تفاصيل التوصيل.' : 'Sign in with an active delivery-agent account to view delivery details.'}
        action={
          <ActionButton
            label={isArabic ? 'تسجيل الدخول' : 'Sign in'}
            onPress={() => void openLogin()}
            testID="delivery-details-login"
          />
        }
      />
    );
  } else if (detailsQuery.isLoading) {
    pageContent = (
      <View style={styles.stateCard}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>
          {isArabic ? 'جارٍ تحميل تفاصيل الطلب…' : 'Loading order details…'}
        </Text>
      </View>
    );
  } else if (detailsQuery.isError || !data) {
    const status = getErrorStatus(detailsQuery.error);
    pageContent = (
      <StateCard
        icon={status === 403 ? 'shield-lock-outline' : 'cloud-alert-outline'}
        title={
          status === 401
            ? isArabic ? 'انتهت الجلسة' : 'Session expired'
            : status === 403
              ? isArabic ? 'حساب المندوب غير مفعّل' : 'Delivery-agent account is inactive'
              : status === 404
                ? isArabic ? 'الطلب غير مسند إلى حسابك' : 'Order is not assigned to your account'
                : isArabic ? 'تعذر تحميل تفاصيل الطلب' : 'Could not load order details'
        }
        body={
          status === 401
            ? isArabic ? 'سجّل الدخول مجددًا للمتابعة.' : 'Sign in again to continue.'
            : status === 403
              ? isArabic ? 'تواصل مع الإدارة للتحقق من صلاحية حسابك.' : 'Contact an administrator to verify your account access.'
              : status === 404
                ? isArabic ? 'تأكد من أن الإدارة أسندت هذا الطلب إليك.' : 'Confirm that an administrator assigned this order to you.'
                : isArabic ? 'تحقق من اتصالك ثم أعد المحاولة.' : 'Check your connection and retry.'
        }
        action={
          status === 401
            ? <ActionButton label={isArabic ? 'تسجيل الدخول' : 'Sign in'} onPress={() => void openLogin()} testID="delivery-details-relogin" />
            : status === 403 || status === 404
              ? <ActionButton label={isArabic ? 'العودة للوحة المندوب' : 'Back to dashboard'} onPress={() => router.replace('/delivery-dashboard')} testID="delivery-details-dashboard" />
              : <ActionButton label={isArabic ? 'إعادة المحاولة' : 'Retry'} onPress={() => void detailsQuery.refetch()} testID="delivery-details-retry" />
        }
      />
    );
  } else {
    const trackingCopy = sharingHere
      ? isArabic ? 'الزبون شايف موقعك هلأ' : 'The customer sees your location now'
      : isArabic ? 'موقعك ما عم يوصل للزبون' : 'The customer does not see your location';
    const due = Number(data.dueSyp) > 0;

    pageContent = (
      <>
        <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.cardHeading, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
            <View style={styles.orderTitleBlock}>
              <Text style={[styles.eyebrow, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'تفاصيل التوصيل' : 'DELIVERY DETAILS'}
              </Text>
              <Text style={[styles.orderReference, { color: colors.foreground }]}>{data.orderReference}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: isCancelled ? colors.muted : isDelivered ? colors.success : colors.secondary }]}>
              <Text style={[styles.statusText, { color: isCancelled ? colors.destructive : isDelivered ? colors.successForeground : colors.secondaryForeground }]}>
                {isCancelled
                  ? isArabic ? 'ملغي' : 'Cancelled'
                  : failed
                    ? isArabic ? 'ما تسلّم' : 'Not delivered'
                    : stageCopy[data.status][locale]}
              </Text>
            </View>
          </View>
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <View style={[styles.metaLine, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.metaLabel, { color: colors.mutedForeground }]}>
              {isArabic ? 'تاريخ الإسناد' : 'Assigned'}
            </Text>
            <Text style={[styles.metaValue, { color: colors.foreground }]}>
              {formatDate(data.assignedAt, locale)}
            </Text>
          </View>
          <View style={[styles.separator, { backgroundColor: colors.border }]} />
          <View style={[styles.recipientRow, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
            <View style={styles.recipientCopy}>
              <Text style={[styles.metaLabel, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'المستلم' : 'Recipient'}
              </Text>
              <Text style={[styles.recipientName, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {data.recipientName}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isArabic ? `اتصال بـ ${data.recipientName}` : `Call ${data.recipientName}`}
              onPress={() => void openPhone()}
              style={[styles.contactButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="delivery-details-call"
            >
              <MaterialCommunityIcons name="phone-outline" size={18} color={colors.foreground} />
              <Text style={[styles.contactText, { color: colors.foreground }]}>
                {isArabic ? 'اتصال' : 'Call'}
              </Text>
            </Pressable>
          </View>
        </View>

        {!isCancelled && !isDelivered ? (
          <View
            style={[styles.dueCard, { backgroundColor: due || held ? colors.secondary : colors.success, borderColor: due || held ? colors.primary : colors.border, flexDirection: isArabic ? 'row-reverse' : 'row' }]}
            testID="delivery-details-due"
          >
            <MaterialCommunityIcons name={due ? 'cash' : held ? 'cash-clock' : 'check-circle-outline'} size={26} color={due || held ? colors.primary : colors.successForeground} />
            <View style={styles.recipientCopy}>
              <Text style={[styles.dueLabel, { color: due || held ? colors.secondaryForeground : colors.successForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {due
                  ? isArabic ? 'بتستلم من الزبون كاش' : 'Collect in cash'
                  : data.isPaid
                    ? isArabic ? 'الطلب مدفوع' : 'Already paid'
                    : held
                      ? isArabic ? 'دفعته ما تأكدت لسا' : 'Its payment is not confirmed yet'
                      : isArabic ? 'الدفع شام كاش للمتجر' : 'Paid to the store by Sham Cash'}
              </Text>
              <Text style={[styles.dueAmount, { color: due || held ? colors.foreground : colors.successForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {due ? formatSypAmount(data.dueSyp, locale) : isArabic ? 'ما بتاخد كاش' : 'Take no cash'}
              </Text>
            </View>
          </View>
        ) : null}

        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
            {isArabic ? `المنتجات المطلوبة · ${data.items.length}` : `Items · ${data.items.length}`}
          </Text>
          {data.items.length > 0 ? (
            data.items.map((item, index) => (
              <ProductRow
                key={`${data.orderId}-${index}`}
                item={item}
                locale={locale}
              />
            ))
          ) : (
            <Text style={[styles.emptyText, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
              {isArabic ? 'لا توجد منتجات مسجلة لهذا الطلب.' : 'No items are recorded for this order.'}
            </Text>
          )}
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.sectionHeader, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {isArabic ? 'وجهة التوصيل' : 'Delivery destination'}
            </Text>
            {!data.destination ? (
              <Text style={[styles.mapHint, { color: colors.mutedForeground }]}>
                {isArabic ? 'ما في موقع محدد على الخريطة' : 'No location set on the map'}
              </Text>
            ) : null}
          </View>
          <Text style={[styles.addressTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
            {[isArabic ? data.cityAr : data.cityEn, data.area].filter(Boolean).join(isArabic ? ' — ' : ' · ')}
          </Text>
          <Text style={[styles.addressText, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
            {[data.street, data.buildingApartment, data.addressDetails].filter(Boolean).join(isArabic ? '، ' : ', ')}
          </Text>
          {data.deliveryInstructions ? (
            <View style={[styles.instructions, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.instructionsLabel, { color: colors.secondaryForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'ملاحظة الزبون' : 'Customer note'}
              </Text>
              <Text style={[styles.addressText, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {data.deliveryInstructions}
              </Text>
            </View>
          ) : null}
          {/* A map only when it has something to show the courier. */}
          {(destinationPoint || agentLocation) && !isDelivered && !isCancelled ? (
            <TrackingMap
              locale={locale}
              agentLocation={agentLocation}
              destination={destinationPoint}
              statusBanner={trackingCopy}
              isLiveConnected={false}
              trackingActive={data.trackingActive}
              isCancelled={Boolean(isCancelled)}
              isDelivered={Boolean(isDelivered)}
              hasAssignment
            />
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => void openDirections()}
            style={[styles.mapsButton, { borderColor: colors.border, flexDirection: isArabic ? 'row-reverse' : 'row' }]}
            testID="delivery-details-open-maps"
          >
            <MaterialCommunityIcons name="map-outline" size={19} color={colors.foreground} />
            <Text style={[styles.mapsText, { color: colors.foreground }]}>
              {isArabic ? 'فتح الاتجاهات' : 'Open directions'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.sectionHeader, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {isArabic ? 'مراحل التوصيل' : 'Delivery stages'}
            </Text>
            <MaterialCommunityIcons name="progress-check" size={20} color={colors.primary} />
          </View>
          <DeliveryStepList data={data} locale={locale} />
          {actionMessage ? (
            <View style={[styles.feedback, { backgroundColor: colors.success }]}>
              <MaterialCommunityIcons name="check-circle-outline" size={17} color={colors.successForeground} />
              <Text style={[styles.feedbackText, { color: colors.successForeground }]}>{actionMessage}</Text>
            </View>
          ) : null}
          {actionError ? (
            <View style={[styles.feedback, { backgroundColor: colors.muted }]}>
              <MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.destructive} />
              <Text style={[styles.feedbackText, { color: colors.destructive }]}>{actionError}</Text>
            </View>
          ) : null}
          {failed ? <FailedNotice failed={failed} locale={locale} /> : null}
          {askingWhy && onTheRoad ? <FailureForm busy={statusMutation.isPending} locale={locale} onCancel={() => setAskingWhy(false)} onSend={(reason, note) => void reportFailure(reason, note)} /> : null}
          {confirmDelivery ? (
            <View style={[styles.confirmCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.confirmTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {due
                  ? isArabic ? `استلمت ${formatSypAmount(data.dueSyp, locale)} كاش من الزبون؟` : `Did you collect ${formatSypAmount(data.dueSyp, locale)} in cash?`
                  : isArabic ? 'الزبون استلم طلبه؟' : 'Did the customer get the order?'}
              </Text>
              <Text style={[styles.confirmBody, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic
                  ? 'بيتسجّل الطلب «وصل» وبيوقف بث موقعك. ما فيك ترجع عنها من هون.'
                  : 'The order is recorded as delivered and your location stops. You cannot undo it here.'}
              </Text>
              <View style={[styles.confirmActions, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
                <ActionButton
                  label={due ? (isArabic ? 'إي، قبضت وسلّمت' : 'Yes, paid and delivered') : isArabic ? 'إي، سلّمته' : 'Yes, delivered'}
                  loading={statusMutation.isPending}
                  onPress={() => void updateStage('delivered')}
                  testID="delivery-details-confirm-delivered"
                />
                <ActionButton
                  label={isArabic ? 'إلغاء' : 'Cancel'}
                  variant="outline"
                  disabled={statusMutation.isPending}
                  onPress={() => setConfirmDelivery(false)}
                  testID="delivery-details-cancel-confirmation"
                />
              </View>
            </View>
          ) : null}
          {onTheRoad && !isCancelled ? (
            <View style={[styles.shareRow, { backgroundColor: sharingHere ? colors.success : colors.muted, flexDirection: isArabic ? 'row-reverse' : 'row' }]} testID="delivery-details-sharing">
              <MaterialCommunityIcons name={sharingHere ? 'crosshairs-gps' : 'crosshairs-off'} size={18} color={sharingHere ? colors.successForeground : colors.mutedForeground} />
              <Text style={[styles.shareText, { color: sharingHere ? colors.successForeground : colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {sharingHere
                  ? sharing.problem === 'signal'
                    ? isArabic ? 'النت ضعيف، بنبعت موقعك أول ما يرجع.' : 'Weak connection. Your location is sent once it is back.'
                    : isArabic ? 'الزبون شايف موقعك. خلّي التطبيق مفتوح بالطريق.' : 'The customer sees your location. Keep the app open on the way.'
                  : sharing.problem === 'permission'
                    ? isArabic ? 'الجوال مانع الموقع. اسمح فيه من إعدادات الجوال، أو كمّل التوصيل بلاه.' : 'Location is blocked on this phone. Allow it in settings, or go on without it.'
                    : isArabic ? 'الزبون مو شايف موقعك.' : 'The customer does not see your location.'}
              </Text>
              {!sharingHere ? (
                <Pressable accessibilityRole="button" disabled={startingShare} onPress={() => void share(data.assignmentId)} style={[styles.shareButton, { backgroundColor: colors.card, borderColor: colors.border }]} testID="delivery-details-share">
                  {startingShare ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={[styles.contactText, { color: colors.foreground }]}>{isArabic ? 'شارك موقعي' : 'Share it'}</Text>}
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {held && !isCancelled ? (
            <View style={[styles.feedback, { backgroundColor: colors.secondary }]} testID="delivery-details-held">
              <MaterialCommunityIcons name="cash-clock" size={17} color={colors.secondaryForeground} />
              <Text style={[styles.feedbackText, { color: colors.secondaryForeground }]}>
                {isArabic ? 'لا تاخده هلأ: ناطرين المتجر يأكد وصول دفعته. بس تتأكد بيطلعلك زر التوصيل هون.' : 'Do not take it yet: the store is still confirming its payment. The delivery button shows here after that.'}
              </Text>
            </View>
          ) : next && !isCancelled && !isDelivered && !confirmDelivery && !(askingWhy && onTheRoad) ? (
            <>
              <ActionButton
                label={failed ? (isArabic ? 'رايح أجرّب مرة تانية' : 'I am trying again') : stageActionLabel(data.status, locale)}
                loading={statusMutation.isPending}
                onPress={() =>
                  next === 'delivered'
                    ? setConfirmDelivery(true)
                    : void updateStage(next)
                }
                testID={`delivery-details-next-${next}`}
              />
              {next === 'arrived' || failed ? (
                <ActionButton
                  label={isArabic ? 'سلّمت الطلب' : 'I delivered it'}
                  variant="outline"
                  disabled={statusMutation.isPending}
                  onPress={() => setConfirmDelivery(true)}
                  testID="delivery-details-next-delivered"
                />
              ) : null}
              {onTheRoad ? (
                <Pressable accessibilityRole="button" disabled={statusMutation.isPending} onPress={() => { setActionMessage(null); setAskingWhy(true); }} style={styles.missButton} testID="delivery-details-failed">
                  <Text style={[styles.missText, { color: colors.destructive }]}>{isArabic ? 'ما قدرت سلّم' : 'I could not deliver it'}</Text>
                </Pressable>
              ) : null}
            </>
          ) : isDelivered ? (
            <View style={[styles.completedBanner, { backgroundColor: colors.success }]}>
              <MaterialCommunityIcons name="check-circle" size={19} color={colors.successForeground} />
              <Text style={[styles.completedText, { color: colors.successForeground }]}>
                {isArabic ? 'تم تسجيل التسليم بنجاح.' : 'Delivery has been recorded.'}
              </Text>
            </View>
          ) : null}
        </View>
      </>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: topInset,
            borderBottomColor: colors.border,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'العودة' : 'Go back'}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace('/delivery-dashboard')
          }
          style={[styles.backButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-details-back"
        >
          <MaterialCommunityIcons name={isArabic ? 'arrow-right' : 'arrow-left'} size={20} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerTitleBlock}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            {isArabic ? 'تفاصيل التوصيل' : 'Delivery details'}
          </Text>
          {data ? (
            <Text style={[styles.headerReference, { color: colors.mutedForeground }]}>{data.orderReference}</Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isArabic ? 'تحديث التفاصيل' : 'Refresh details'}
          accessibilityState={{ busy: detailsQuery.isFetching }}
          disabled={!validOrderId || !authenticated || detailsQuery.isFetching}
          onPress={() => void detailsQuery.refetch()}
          style={[styles.refreshButton, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="delivery-details-refresh"
        >
          <MaterialCommunityIcons name="refresh" size={19} color={colors.foreground} />
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {pageContent}
      </ScrollView>
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  testID,
  variant = 'primary',
  loading = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  testID: string;
  variant?: 'primary' | 'outline';
  loading?: boolean;
  disabled?: boolean;
}) {
  const colors = useOnboardingColors();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.actionButton,
        {
          backgroundColor: primary ? colors.foreground : colors.card,
          borderColor: colors.border,
          opacity: disabled || loading ? 0.65 : 1,
        },
      ]}
      testID={testID}
    >
      {loading ? <ActivityIndicator size="small" color={primary ? colors.card : colors.foreground} /> : null}
      <Text style={[styles.actionButtonText, { color: primary ? colors.card : colors.foreground }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function StateCard({
  icon,
  title,
  body,
  action,
}: {
  icon: 'alert-circle-outline' | 'account-lock-outline' | 'cloud-alert-outline' | 'shield-lock-outline';
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  const colors = useOnboardingColors();
  return (
    <View style={[styles.stateCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <MaterialCommunityIcons name={icon} size={34} color={colors.primary} />
      <Text style={[styles.stateTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.stateBody, { color: colors.mutedForeground }]}>{body}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBlock: { flex: 1, alignItems: 'center' },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16, textAlign: 'center' },
  headerReference: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, writingDirection: 'ltr' },
  refreshButton: {
    width: 40,
    height: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: 15,
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 13,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  summaryCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 15,
    gap: 11,
  },
  cardHeading: { alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  orderTitleBlock: { flex: 1, gap: 2 },
  eyebrow: { fontFamily: 'Cairo_500Medium', fontSize: 9 },
  orderReference: { fontFamily: 'Cairo_700Bold', fontSize: 15, writingDirection: 'ltr' },
  statusBadge: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5, maxWidth: '50%' },
  statusText: { fontFamily: 'Cairo_600SemiBold', fontSize: 10, textAlign: 'center' },
  separator: { height: StyleSheet.hairlineWidth, width: '100%' },
  metaLine: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  metaLabel: { fontFamily: 'Cairo_400Regular', fontSize: 10 },
  metaValue: { fontFamily: 'Cairo_500Medium', fontSize: 10, textAlign: 'right' },
  dueCard: { borderWidth: 1, borderRadius: 20, padding: 14, alignItems: 'center', gap: 12 },
  dueLabel: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  dueAmount: { fontFamily: 'Cairo_700Bold', fontSize: 19, lineHeight: 29 },
  shareRow: { borderRadius: 14, padding: 10, alignItems: 'center', gap: 8 },
  shareText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 11, lineHeight: 18 },
  shareButton: { minHeight: 38, minWidth: 84, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' },
  recipientRow: { alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  recipientCopy: { flex: 1, gap: 2 },
  recipientName: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  contactButton: {
    minHeight: 40,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  contactText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  sectionCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 22, padding: 15, gap: 11 },
  sectionHeader: { alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 14, flexShrink: 1 },
  productRow: { minHeight: 64, alignItems: 'center', gap: 10 },
  productThumb: {
    width: 54,
    height: 54,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 15,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: { width: '100%', height: '100%' },
  productText: { flex: 1, gap: 2 },
  productName: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 18 },
  productMeta: { fontFamily: 'Cairo_400Regular', fontSize: 9 },
  quantity: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  emptyText: { fontFamily: 'Cairo_400Regular', fontSize: 11 },
  mapHint: { fontFamily: 'Cairo_400Regular', fontSize: 9 },
  addressTitle: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  addressText: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 17 },
  instructions: { borderRadius: 13, padding: 10, gap: 3 },
  instructionsLabel: { fontFamily: 'Cairo_700Bold', fontSize: 10 },
  mapsButton: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  mapsText: { fontFamily: 'Cairo_600SemiBold', fontSize: 11 },
  steps: { gap: 8 },
  stepRow: { alignItems: 'center', gap: 8, minHeight: 25 },
  stepText: { flex: 1, fontSize: 11, lineHeight: 17 },
  currentStepPill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  currentStepText: { fontFamily: 'Cairo_600SemiBold', fontSize: 8 },
  cancelledNotice: { borderRadius: 12, padding: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  cancelledText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 10 },
  feedback: { borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  feedbackText: { flex: 1, fontFamily: 'Cairo_500Medium', fontSize: 10, lineHeight: 16 },
  confirmCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, padding: 12, gap: 8 },
  confirmTitle: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  confirmBody: { fontFamily: 'Cairo_400Regular', fontSize: 10, lineHeight: 16 },
  confirmActions: { gap: 8, flexWrap: 'wrap' },
  completedBanner: { minHeight: 44, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12 },
  completedText: { fontFamily: 'Cairo_700Bold', fontSize: 11 },
  actionButton: {
    minHeight: 46,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 13,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  missButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  missText: { fontFamily: 'Cairo_700Bold', fontSize: 12.5, textDecorationLine: 'underline' },
  actionButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 12, textAlign: 'center' },
  stateCard: {
    minHeight: 190,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 15, textAlign: 'center' },
  stateBody: { fontFamily: 'Cairo_400Regular', fontSize: 12, lineHeight: 19, textAlign: 'center' },
});

import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getGetDeliveryHistoryQueryKey,
  getListDeliveryAssignmentsQueryKey,
  useGetDeliveryAgentOrderDetails,
  useUpdateDeliveryAssignmentStatus,
  type DeliveryAgentOrderDetails,
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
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
import { TrackingMap } from '@/components/tracking/TrackingMap';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { resolveCatalogImage } from '@/lib/guestHomeCatalog';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

type DeliveryStage = 'preparing' | 'out_for_delivery' | 'arrived' | 'delivered';

const stageCopy: Record<
  DeliveryAgentOrderDetails['status'],
  { ar: string; en: string }
> = {
  assigned: { ar: 'تم استلام الطلب', en: 'Order received' },
  preparing: { ar: 'جار تجهيز الطلب', en: 'Preparing order' },
  out_for_delivery: { ar: 'خرج الطلب للتوصيل', en: 'Out for delivery' },
  arrived: { ar: 'وصل المندوب', en: 'Agent arrived' },
  delivered: { ar: 'تم تسليم الطلب', en: 'Delivered' },
  cancelled: { ar: 'تم إلغاء التوصيل', en: 'Delivery cancelled' },
};

const progressStages: Array<{
  status: DeliveryAgentOrderDetails['status'];
  icon: 'check-circle' | 'circle' | 'circle-outline';
}> = [
  { status: 'assigned', icon: 'check-circle' },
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
  return progressStages.findIndex((step) => step.status === status);
}

function nextStage(status: DeliveryAgentOrderDetails['status']): DeliveryStage | null {
  switch (status) {
    case 'assigned':
      return 'preparing';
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
    assigned: { ar: 'بدء تجهيز الطلب', en: 'Start preparing' },
    preparing: { ar: 'بدء التوصيل', en: 'Start delivery' },
    out_for_delivery: { ar: 'تأكيد الوصول إلى العنوان', en: 'Confirm arrival' },
    arrived: { ar: 'تأكيد تسليم الطلب', en: 'Confirm delivery' },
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
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const detailsQuery = useGetDeliveryAgentOrderDetails(
    validOrderId ? orderId : '',
    { query: { enabled: authenticated && validOrderId, retry: false } },
  );
  const statusMutation = useUpdateDeliveryAssignmentStatus();
  const data = detailsQuery.data;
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
    setActionError(null);
    setActionMessage(null);
    setConfirmDelivery(false);
    try {
      await statusMutation.mutateAsync({
        assignmentId: data.assignmentId,
        data: { status },
      });
      await Promise.all([
        detailsQuery.refetch(),
        queryClient.invalidateQueries({ queryKey: getListDeliveryAssignmentsQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetDeliveryHistoryQueryKey() }),
      ]);
      setActionMessage(
        status === 'delivered'
          ? isArabic
            ? 'تم تسجيل التسليم وإيقاف التتبع.'
            : 'Delivery was recorded and tracking has stopped.'
          : isArabic
            ? 'تم تحديث مرحلة التوصيل.'
            : 'Delivery stage updated.',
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

  const next = data ? nextStage(data.status) : null;
  const isCancelled = data?.status === 'cancelled' || data?.orderStatus === 'cancelled';
  const isDelivered = data?.status === 'delivered';
  const hasCoordinates = Boolean(data?.destination || data?.latestLocation);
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
    const currentStageLabel = stageCopy[data.status][locale];
    const trackingCopy = data.latestLocation
      ? data.latestLocation.isStale
        ? isArabic ? 'آخر موقع محفوظ — قديم' : 'Last saved location — stale'
        : isArabic ? 'آخر موقع محفوظ' : 'Last saved location'
      : data.trackingActive
        ? isArabic ? 'التتبع مفعّل؛ بانتظار أول موقع محفوظ' : 'Tracking is active; waiting for the first saved location'
        : isArabic ? 'لم يبدأ المندوب مشاركة الموقع' : 'Location sharing has not started';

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
            <Text style={[styles.mapHint, { color: colors.mutedForeground }]}>
              {hasCoordinates
                ? isArabic ? 'بيانات الموقع المسجلة' : 'Recorded location data'
                : isArabic ? 'ما في موقع محدد على الخريطة' : 'No location set on the map'}
            </Text>
          </View>
          <Text style={[styles.addressTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
            {[isArabic ? data.cityAr : data.cityEn, data.area].filter(Boolean).join(isArabic ? ' — ' : ' · ')}
          </Text>
          <Text style={[styles.addressText, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
            {[data.street, data.buildingApartment].filter(Boolean).join(isArabic ? '، ' : ', ')}
          </Text>
          {data.deliveryInstructions ? (
            <View style={[styles.instructions, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.instructionsLabel, { color: colors.secondaryForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'تعليمات التوصيل' : 'Delivery instructions'}
              </Text>
              <Text style={[styles.addressText, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {data.deliveryInstructions}
              </Text>
            </View>
          ) : null}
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
          {confirmDelivery ? (
            <View style={[styles.confirmCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Text style={[styles.confirmTitle, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic ? 'هل تؤكد استلام العميل للطلب؟' : 'Confirm that the customer received the order?'}
              </Text>
              <Text style={[styles.confirmBody, { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' }]}>
                {isArabic
                  ? 'سيتم تسجيل الطلب كمُسلّم وإيقاف التتبع. لا يمكن التراجع عن هذه الخطوة من هذه الشاشة.'
                  : 'The order will be recorded as delivered and tracking will stop. This action cannot be undone here.'}
              </Text>
              <View style={[styles.confirmActions, { flexDirection: isArabic ? 'row-reverse' : 'row' }]}>
                <ActionButton
                  label={isArabic ? 'تأكيد التسليم' : 'Confirm delivery'}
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
          {next && !isCancelled && !isDelivered && !confirmDelivery ? (
            <ActionButton
              label={stageActionLabel(data.status, locale)}
              loading={statusMutation.isPending}
              onPress={() =>
                next === 'delivered'
                  ? setConfirmDelivery(true)
                  : void updateStage(next)
              }
              testID={`delivery-details-next-${next}`}
            />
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

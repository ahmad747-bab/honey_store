import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetCartQueryKey,
  getGetOrderQueryKey,
  getGetOrderTrackingQueryKey,
  useCancelOrder,
  useGetOrderTracking,
  type DeliveryLocationSnapshot,
  type OrderTrackingSnapshot,
} from '@workspace/api-client-react';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Socket } from 'socket.io-client';
import { ConfirmModal } from '@/components/account/shared';
import { TrackingMap } from '@/components/tracking/TrackingMap';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { createTrackingSocket } from '@/lib/trackingSocket';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

const STALE_LOCATION_MS = 120_000;

type ConnectionState = 'connecting' | 'live' | 'reconnecting' | 'offline';

const copy = {
  ar: {
    title: 'تتبع الطلب',
    broadcast: {
      live: 'بث مباشر',
      connecting: 'جارٍ الاتصال',
      reconnecting: 'إعادة الاتصال',
      offline: 'تحديث تلقائي',
    },
    etaTitle: 'الوقت التقديري للوصول',
    etaFallback: 'بيظهر الوقت لما ينطلق المندوب',
    etaOnTheWay: 'المندوب بالطريق لعندك',
    etaArrived: 'المندوب وصل لعندك',
    etaFailed: 'ما قدرنا نسلّمك الطلب',
    etaDelivered: 'تم تسليم الطلب',
    etaCancelled: 'تم إلغاء الطلب',
    etaMinutes: (minutes: number) => `خلال ${minutes} دقيقة تقريبًا`,
    agentTitle: 'مندوب التوصيل',
    noAgent: 'لم يُعيّن مندوب توصيل بعد',
    noAgentHint: 'أول ما نحدد المندوب بيظهر اسمه ورقمه هون.',
    call: 'اتصال',
    stagesTitle: 'مراحل التوصيل',
    stages: [
      'تم استلام الطلب',
      'جارٍ تجهيز الطلب',
      'خرج الطلب للتوصيل',
      'تم تسليم الطلب',
    ],
    statusBanner: {
      pending_confirmation: 'تم استلام الطلب • قيد المراجعة',
      assigned: 'جارٍ تجهيز الطلب',
      preparing: 'جارٍ تجهيز الطلب',
      out_for_delivery: 'خرج الطلب للتوصيل',
      arrived: 'وصل المندوب إلى العنوان',
      delivered: 'تم تسليم الطلب بنجاح',
      cancelled: 'تم إلغاء الطلب',
    },
    lastUpdate: 'آخر تحديث للموقع',
    staleWarning: 'آخر موقع مسجل قديم (منذ أكثر من دقيقتين). بانتظار تحديث جديد من المندوب.',
    reconnectingNotice: 'انقطع الاتصال المباشر مؤقتًا؛ تتم إعادة الاتصال وتحديث الحالة تلقائيًا.',
    cancelledNotice: 'تم إلغاء هذا الطلب وتوقفت عملية التوصيل والتتبع.',
    deliveredNotice: 'تم تسليم الطلب بنجاح وأُوقفت مشاركة الموقع تلقائيًا.',
    refresh: 'تحديث الآن',
    backToOrder: 'تفاصيل الطلب',
    home: 'العودة للرئيسية',
    cancel: 'إلغاء الطلب',
    cancelPrompt: 'متأكد بدك تلغي الطلب؟ إذا كنت دافع حقه، منرجّعلك ياه.',
    cancelError: 'تعذر إلغاء الطلب.',
    loading: 'جارٍ تحميل بيانات التتبع...',
    missing: 'لم يتم العثور على رقم الطلب.',
    invalid: 'رقم الطلب غير صالح.',
    error: 'تعذر تحميل بيانات التتبع. تحقق من الاتصال وحاول مرة أخرى.',
    notFound: 'هذا الطلب غير موجود أو لا تملك صلاحية عرضه.',
    signIn: 'سجّل الدخول لتتبع طلبك',
    signInNote: 'يلزم تسجيل الدخول بحساب مالك الطلب لعرض التتبع.',
    login: 'تسجيل الدخول',
    retry: 'إعادة المحاولة',
  },
  en: {
    title: 'Track order',
    broadcast: {
      live: 'Live',
      connecting: 'Connecting',
      reconnecting: 'Reconnecting',
      offline: 'Auto-updating',
    },
    etaTitle: 'Estimated arrival',
    etaFallback: 'Shown once the courier sets off',
    etaOnTheWay: 'The courier is on the way to you',
    etaArrived: 'The courier has arrived',
    etaFailed: 'We could not deliver your order',
    etaDelivered: 'Order delivered',
    etaCancelled: 'Order cancelled',
    etaMinutes: (minutes: number) => `About ${minutes} min`,
    agentTitle: 'Delivery agent',
    noAgent: 'No delivery agent assigned yet',
    noAgentHint: 'Their name and number appear here once assigned.',
    call: 'Call',
    stagesTitle: 'Delivery progress',
    stages: [
      'Order received',
      'Preparing order',
      'Out for delivery',
      'Order delivered',
    ],
    statusBanner: {
      pending_confirmation: 'Order received • Under review',
      assigned: 'Preparing your order',
      preparing: 'Preparing your order',
      out_for_delivery: 'Out for delivery',
      arrived: 'Delivery agent arrived',
      delivered: 'Order delivered',
      cancelled: 'Order cancelled',
    },
    lastUpdate: 'Last location update',
    staleWarning: 'Last recorded location is stale (over 2 minutes old). Waiting for a new update.',
    reconnectingNotice: 'Live connection was interrupted; reconnecting and polling automatically.',
    cancelledNotice: 'This order was cancelled and delivery tracking has stopped.',
    deliveredNotice: 'This order has been delivered and location sharing has stopped.',
    refresh: 'Refresh now',
    backToOrder: 'Order details',
    home: 'Back to home',
    cancel: 'Cancel order',
    cancelPrompt: 'Cancel this order? If you already paid for it, we return the money.',
    cancelError: 'The order could not be cancelled.',
    loading: 'Loading tracking data...',
    missing: 'An order reference is missing.',
    invalid: 'The order ID is invalid.',
    error: 'Tracking data could not be loaded. Check your connection and try again.',
    notFound: 'This order does not exist or you do not have access to it.',
    signIn: 'Sign in to track your order',
    signInNote: 'You must sign in with the order owner account to view tracking.',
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

function formatTime(value: string, locale: 'ar' | 'en'): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  try {
    return date.toLocaleTimeString(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return value;
  }
}

function computeStageState(
  snapshot: OrderTrackingSnapshot,
): { completedCount: number; activeIndex: number | null } {
  if (snapshot.orderStatus === 'cancelled' || snapshot.assignment?.status === 'cancelled') {
    return { completedCount: 0, activeIndex: null };
  }
  if (snapshot.orderStatus === 'fulfilled' || snapshot.assignment?.status === 'delivered') {
    return { completedCount: 4, activeIndex: null };
  }
  const stage = snapshot.assignment?.status;
  // The courier at the door is still the delivery stage; the banner says that they arrived.
  if (stage === 'out_for_delivery' || stage === 'arrived') return { completedCount: 2, activeIndex: 2 };
  if (stage === 'preparing' || stage === 'assigned') return { completedCount: 1, activeIndex: 1 };
  // The store has not started on the order yet.
  return { completedCount: 1, activeIndex: null };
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

  const [connectionState, setConnectionState] = useState<ConnectionState>('offline');
  const [liveLocation, setLiveLocation] = useState<DeliveryLocationSnapshot | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const socketRef = useRef<Socket | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelFailed, setCancelFailed] = useState(false);

  const trackingQuery = useGetOrderTracking(orderId ?? '', {
    query: {
      enabled: Boolean(validOrderId && authenticated),
      retry: false,
      // Secure polling fallback when Socket.IO is disconnected or reconnecting
      refetchInterval: (query) => {
        if (connectionState === 'live') return false;
        const latest = query.state.data;
        if (latest?.orderStatus === 'cancelled' || latest?.orderStatus === 'fulfilled') return false;
        return latest?.assignment?.trackingActive ? 5_000 : 10_000;
      },
    },
  });

  const cancelMutation = useCancelOrder();
  const snapshot = trackingQuery.data;

  // Periodic clock tick so stale-location detection updates smoothly even between events
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  // Sync REST snapshot location into state when newer
  useEffect(() => {
    if (!snapshot?.latestLocation) return;
    setLiveLocation((prev) => {
      if (!prev) return snapshot.latestLocation;
      const prevTime = new Date(prev.recordedAt).getTime();
      const nextTime = new Date(snapshot.latestLocation!.recordedAt).getTime();
      return nextTime >= prevTime ? snapshot.latestLocation : prev;
    });
  }, [snapshot?.latestLocation]);

  const isTerminal =
    snapshot?.orderStatus === 'cancelled' ||
    snapshot?.orderStatus === 'fulfilled' ||
    snapshot?.assignment?.status === 'delivered' ||
    snapshot?.assignment?.status === 'cancelled';

  // Connect authenticated Socket.IO channel for real-time order updates
  useEffect(() => {
    if (!authenticated || !accessToken || !validOrderId || !orderId || isTerminal) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnectionState('offline');
      return;
    }

    const socket = createTrackingSocket(accessToken);
    if (!socket) {
      setConnectionState('offline');
      return;
    }

    socketRef.current = socket;
    setConnectionState('connecting');

    const subscribe = () => {
      socket.emit(
        'tracking:subscribe',
        { orderId },
        (ack?: { ok?: boolean; snapshot?: OrderTrackingSnapshot }) => {
          if (ack?.ok) {
            setConnectionState('live');
            if (ack.snapshot) {
              queryClient.setQueryData(
                getGetOrderTrackingQueryKey(orderId),
                ack.snapshot,
              );
              if (ack.snapshot.latestLocation) {
                setLiveLocation(ack.snapshot.latestLocation);
              }
            }
          } else {
            setConnectionState('offline');
          }
        },
      );
    };

    socket.on('connect', subscribe);
    socket.on('disconnect', () => setConnectionState('reconnecting'));
    socket.on('connect_error', () => setConnectionState('reconnecting'));
    socket.on(
      'tracking:location',
      (event: { orderId?: string; location?: DeliveryLocationSnapshot }) => {
        if (event?.orderId === orderId && event.location) {
          setLiveLocation(event.location);
        }
      },
    );
    socket.on('tracking:status', (event: { orderId?: string }) => {
      if (event?.orderId === orderId) {
        void queryClient.invalidateQueries({
          queryKey: getGetOrderTrackingQueryKey(orderId),
        });
        void queryClient.invalidateQueries({
          queryKey: getGetOrderQueryKey(orderId),
        });
      }
    });

    return () => {
      socket.emit('tracking:unsubscribe', { orderId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, authenticated, isTerminal, orderId, queryClient, validOrderId]);

  const effectiveLocation = useMemo(() => {
    const loc = liveLocation ?? snapshot?.latestLocation ?? null;
    if (!loc) return null;
    const recordedMs = new Date(loc.recordedAt).getTime();
    const isStale =
      loc.isStale ||
      (Number.isFinite(recordedMs) && nowTick - recordedMs > STALE_LOCATION_MS);
    return { ...loc, isStale };
  }, [liveLocation, nowTick, snapshot?.latestLocation]);

  const direction = isArabic ? 'row-reverse' : 'row';
  const textDirection = isArabic ? 'rtl' : 'ltr';
  const bottomInset =
    Platform.OS === 'web'
      ? Math.max(insets.bottom, 34)
      : Math.max(insets.bottom, 10);
  const statusBarTop =
    Platform.OS === 'web'
      ? Math.max(insets.top, 67)
      : Math.max(insets.top, 8);

  const goHome = useCallback(() => {
    if (orderId) {
      void queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(orderId) });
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

  const callAgent = useCallback((phone: string) => {
    void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`);
  }, []);

  const cancelOrder = useCallback(() => {
    if (!orderId || !snapshot) return;
    setCancelFailed(false);
          void cancelMutation
            .mutateAsync({ orderId })
            .then(async () => {
              await queryClient.invalidateQueries({
                queryKey: getGetOrderTrackingQueryKey(orderId),
              });
              await queryClient.invalidateQueries({
                queryKey: getGetOrderQueryKey(orderId),
              });
            })
            .then(() => setConfirmCancel(false))
            .catch(() => setCancelFailed(true));
  }, [cancelMutation, orderId, queryClient, snapshot]);

  const errorCode =
    trackingQuery.error &&
    typeof trackingQuery.error === 'object' &&
    'data' in trackingQuery.error &&
    trackingQuery.error.data &&
    typeof trackingQuery.error.data === 'object' &&
    'code' in trackingQuery.error.data
      ? String(trackingQuery.error.data.code)
      : null;

  const stageState = snapshot ? computeStageState(snapshot) : null;
  const isCancelled =
    snapshot?.orderStatus === 'cancelled' ||
    snapshot?.assignment?.status === 'cancelled';
  const isDelivered =
    snapshot?.orderStatus === 'fulfilled' ||
    snapshot?.assignment?.status === 'delivered';

  const statusBannerText = snapshot
    ? isCancelled
      ? text.statusBanner.cancelled
      : isDelivered
        ? text.statusBanner.delivered
        : snapshot.assignment
          ? snapshot.assignment.failed
            ? text.etaFailed
            : text.statusBanner[snapshot.assignment.status]
          : text.statusBanner.pending_confirmation
    : '';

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

        <View style={styles.headerCenter}>
          <Text
            accessibilityRole="header"
            style={[
              styles.headerTitle,
              { color: colors.foreground, writingDirection: textDirection },
            ]}
          >
            {text.title}
          </Text>
          {snapshot?.orderReference ? (
            <Text
              selectable
              style={[styles.headerRef, { color: colors.mutedForeground }]}
              testID="order-tracking-reference"
            >
              {snapshot.orderReference}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.broadcastBadge,
            {
              backgroundColor:
                connectionState === 'live' ? colors.success : colors.accent,
            },
          ]}
          testID="order-tracking-connection-state"
        >
          <Text
            numberOfLines={1}
            style={[
              styles.broadcastBadgeText,
              {
                color:
                  connectionState === 'live'
                    ? colors.successForeground
                    : colors.accentForeground,
              },
            ]}
          >
            {text.broadcast[connectionState]}
          </Text>
        </View>
      </View>

      {!isSessionReady || (authenticated && trackingQuery.isLoading) ? (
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
      ) : trackingQuery.isError || !snapshot ? (
        <StateMessage
          icon="cloud-alert-outline"
          message={errorCode === 'ORDER_NOT_FOUND' ? text.notFound : text.error}
          colors={colors}
          direction={textDirection}
          onRetry={
            errorCode === 'UNAUTHENTICATED' || errorCode === 'UNAUTHORIZED'
              ? signIn
              : () => void trackingQuery.refetch()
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
              { paddingBottom: bottomInset + 96 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <TrackingMap
              locale={locale}
              agentLocation={effectiveLocation}
              destination={snapshot.assignment?.destination ?? null}
              statusBanner={statusBannerText}
              isLiveConnected={connectionState === 'live' || !trackingQuery.isError}
              trackingActive={Boolean(snapshot.assignment?.trackingActive)}
              isCancelled={isCancelled}
              isDelivered={isDelivered}
              hasAssignment={Boolean(snapshot.assignment)}
            />

            {effectiveLocation ? (
              <View
                style={[
                  styles.updateStrip,
                  {
                    backgroundColor: effectiveLocation.isStale
                      ? colors.accent
                      : colors.card,
                    borderColor: colors.border,
                    flexDirection: direction,
                  },
                ]}
                testID="order-tracking-last-update"
              >
                <MaterialCommunityIcons
                  name={effectiveLocation.isStale ? 'clock-alert-outline' : 'clock-check-outline'}
                  size={16}
                  color={
                    effectiveLocation.isStale
                      ? colors.destructive
                      : colors.primary
                  }
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text
                    style={[
                      styles.updateText,
                      {
                        color: colors.foreground,
                        textAlign: isArabic ? 'right' : 'left',
                      },
                    ]}
                  >
                    {text.lastUpdate}: {formatTime(effectiveLocation.recordedAt, locale)}
                  </Text>
                  {effectiveLocation.isStale ? (
                    <Text
                      style={[
                        styles.helperText,
                        {
                          color: colors.destructive,
                          textAlign: isArabic ? 'right' : 'left',
                        },
                      ]}
                    >
                      {text.staleWarning}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            {connectionState === 'reconnecting' && !isTerminal ? (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: colors.accent, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[
                    styles.helperText,
                    {
                      color: colors.accentForeground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {text.reconnectingNotice}
                </Text>
              </View>
            ) : null}

            {isCancelled ? (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: colors.secondary, borderColor: colors.destructive },
                ]}
              >
                <Text
                  style={[
                    styles.helperText,
                    {
                      color: colors.destructive,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {[text.cancelledNotice, isArabic ? snapshot?.paymentNoteAr : snapshot?.paymentNoteEn].filter(Boolean).join('\n')}
                </Text>
              </View>
            ) : isDelivered ? (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: colors.success, borderColor: colors.border },
                ]}
              >
                <Text
                  style={[
                    styles.helperText,
                    {
                      color: colors.successForeground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {text.deliveredNotice}
                </Text>
              </View>
            ) : null}

            {snapshot.assignment?.failed ? (
              <View
                style={[styles.noticeBox, { backgroundColor: colors.accent, borderColor: colors.destructive }]}
                testID="order-tracking-failed"
              >
                <Text style={[styles.helperText, { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' }]}>
                  {isArabic ? snapshot.assignment.failed.customerAr : snapshot.assignment.failed.customerEn}
                </Text>
              </View>
            ) : null}

            {/* Estimated arrival card */}
            <View
              style={[
                styles.etaCard,
                {
                  backgroundColor: colors.accent,
                  borderColor: colors.primary,
                  flexDirection: direction,
                },
              ]}
              testID="order-tracking-eta"
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[
                    styles.label,
                    {
                      color: colors.mutedForeground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {text.etaTitle}
                </Text>
                <Text
                  style={[
                    styles.etaValue,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {isCancelled
                    ? text.etaCancelled
                    : isDelivered
                      ? text.etaDelivered
                      : snapshot.assignment?.failed
                        ? text.etaFailed
                      : snapshot.assignment?.status === 'arrived'
                        ? text.etaArrived
                      : snapshot.etaAvailable &&
                          typeof snapshot.etaMinutes === 'number'
                        ? text.etaMinutes(snapshot.etaMinutes)
                        : snapshot.assignment?.status === 'out_for_delivery'
                          ? text.etaOnTheWay
                          : text.etaFallback}
                </Text>
              </View>
              <MaterialCommunityIcons
                name="clock-outline"
                size={24}
                color={colors.foreground}
              />
            </View>

            {/* Delivery agent card */}
            <View
              style={[
                styles.agentCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  flexDirection: direction,
                },
              ]}
              testID="order-tracking-agent"
            >
              <View style={[styles.agentIcon, { backgroundColor: colors.accent }]}>
                <MaterialCommunityIcons
                  name="truck-delivery-outline"
                  size={22}
                  color={colors.foreground}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[
                    styles.label,
                    {
                      color: colors.mutedForeground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {text.agentTitle}
                </Text>
                <Text
                  style={[
                    styles.agentName,
                    {
                      color: colors.foreground,
                      textAlign: isArabic ? 'right' : 'left',
                    },
                  ]}
                >
                  {snapshot.assignment?.agentName || text.noAgent}
                </Text>
                {!snapshot.assignment ? (
                  <Text
                    style={[
                      styles.helperText,
                      {
                        color: colors.mutedForeground,
                        textAlign: isArabic ? 'right' : 'left',
                      },
                    ]}
                  >
                    {text.noAgentHint}
                  </Text>
                ) : null}
              </View>
              {snapshot.assignment?.agentPhone && !isCancelled && !isDelivered ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={text.call}
                  onPress={() => callAgent(snapshot.assignment!.agentPhone!)}
                  style={[styles.callButton, { backgroundColor: colors.foreground }]}
                  testID="order-tracking-call-agent"
                >
                  <MaterialCommunityIcons
                    name="phone-outline"
                    size={16}
                    color={colors.card}
                  />
                  <Text style={[styles.callButtonText, { color: colors.card }]}>
                    {text.call}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* 5-stage Delivery Progress card */}
            <View
              style={[
                styles.stagesCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              testID="order-tracking-stages"
            >
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color: colors.foreground,
                    textAlign: isArabic ? 'right' : 'left',
                  },
                ]}
              >
                {text.stagesTitle}
              </Text>
              <View style={styles.stagesList}>
                {text.stages.map((label, index) => {
                  const completed =
                    stageState !== null && index < stageState.completedCount;
                  const active =
                    stageState !== null && stageState.activeIndex === index;
                  return (
                    <View
                      key={label}
                      style={[styles.stageRow, { flexDirection: direction }]}
                      testID={`order-tracking-stage-${index + 1}`}
                    >
                      <View
                        style={[
                          styles.stageIndicator,
                          completed
                            ? {
                                backgroundColor: colors.successForeground,
                                borderColor: colors.successForeground,
                              }
                            : active
                              ? {
                                  backgroundColor: colors.accent,
                                  borderColor: colors.primary,
                                  borderWidth: 2,
                                }
                              : {
                                  backgroundColor: 'transparent',
                                  borderColor: colors.border,
                                  borderWidth: 1.5,
                                },
                        ]}
                      >
                        {completed ? (
                          <MaterialCommunityIcons
                            name="check"
                            size={13}
                            color="#FFFFFF"
                          />
                        ) : active ? (
                          <View
                            style={[
                              styles.stageActiveDot,
                              { backgroundColor: colors.primary },
                            ]}
                          />
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.stageLabel,
                          {
                            color:
                              completed || active
                                ? colors.foreground
                                : colors.mutedForeground,
                            fontFamily:
                              completed || active
                                ? 'Cairo_700Bold'
                                : 'Cairo_400Regular',
                            textAlign: isArabic ? 'right' : 'left',
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => void trackingQuery.refetch()}
              style={[
                styles.secondaryButton,
                { borderColor: colors.border, backgroundColor: colors.card },
              ]}
              testID="order-tracking-refresh"
            >
              {trackingQuery.isFetching ? (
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
            {snapshot.orderStatus === 'pending_confirmation' &&
            // The store accepts a cancellation only until it starts preparing the order.
            snapshot.assignment === null ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: cancelMutation.isPending }}
                disabled={cancelMutation.isPending}
                onPress={() => setConfirmCancel(true)}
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
              onPress={goToOrder}
              style={[styles.primaryButton, { backgroundColor: colors.foreground }]}
              testID="order-tracking-details"
            >
              <Text style={[styles.primaryButtonText, { color: colors.card }]}>
                {text.backToOrder}
              </Text>
            </Pressable>
          </View>
        </>
      )}
      <ConfirmModal
        visible={confirmCancel}
        locale={locale}
        title={text.cancel}
        body={text.cancelPrompt}
        confirmLabel={text.cancel}
        busy={cancelMutation.isPending}
        error={cancelFailed ? text.cancelError : null}
        onConfirm={cancelOrder}
        onCancel={() => setConfirmCancel(false)}
        testID="order-tracking-cancel-dialog"
      />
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
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 16,
    textAlign: 'center',
  },
  headerRef: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 11,
    writingDirection: 'ltr',
  },
  broadcastBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    maxWidth: 96,
  },
  broadcastBadgeText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 10,
    textAlign: 'center',
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 14,
    gap: 12,
  },
  updateStrip: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 10,
  },
  updateText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 11,
  },
  noticeBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  etaCard: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 12,
  },
  etaValue: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 14,
    lineHeight: 22,
  },
  agentCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 12,
  },
  agentIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentName: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 14,
  },
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
  },
  callButtonText: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 12,
  },
  stagesCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 14,
  },
  stagesList: {
    gap: 11,
  },
  stageRow: {
    alignItems: 'center',
    gap: 10,
  },
  stageIndicator: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageActiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stageLabel: {
    flex: 1,
    fontSize: 13,
    lineHeight: 20,
  },
  label: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  helperText: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  stateWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 13,
    paddingHorizontal: 24,
  },
  stateTitle: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    width: '100%',
  },
  primaryButtonText: { fontFamily: 'Cairo_700Bold', fontSize: 13 },
  secondaryButton: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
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
    paddingHorizontal: 18,
    paddingTop: 10,
    gap: 8,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
});

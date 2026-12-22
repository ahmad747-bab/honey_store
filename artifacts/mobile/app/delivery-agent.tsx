import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import {
  getListDeliveryAssignmentsQueryKey,
  useEndDeliveryTracking,
  useListDeliveryAssignments,
  useStartDeliveryTracking,
  useUpdateDeliveryAssignmentStatus,
  useUpdateDeliveryLocation,
  type DeliveryAgentAssignmentItem,
} from '@workspace/api-client-react';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Socket } from 'socket.io-client';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { createTrackingSocket } from '@/lib/trackingSocket';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';
import { useAuth } from '@/providers/AuthProvider';

const NEXT_STAGE: Record<
  string,
  { value: 'preparing' | 'out_for_delivery' | 'arrived' | 'delivered'; ar: string; en: string } | null
> = {
  assigned: { value: 'preparing', ar: 'بدء تجهيز الطلب', en: 'Mark preparing' },
  preparing: { value: 'out_for_delivery', ar: 'خرج الطلب للتوصيل', en: 'Mark out for delivery' },
  out_for_delivery: { value: 'arrived', ar: 'وصلت إلى العنوان', en: 'Mark arrived' },
  arrived: { value: 'delivered', ar: 'تأكيد التسليم وإيقاف التتبع', en: 'Confirm delivered' },
  delivered: null,
  cancelled: null,
};

export default function DeliveryAgentScreen() {
  const { locale } = useAppPreferences();
  const isArabic = locale === 'ar';
  const colors = useOnboardingColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { accessToken, isSessionReady } = useAuth();
  const authenticated = isSessionReady && Boolean(accessToken);

  const assignmentsQuery = useListDeliveryAssignments({
    query: { enabled: authenticated, retry: false },
  });
  const startMutation = useStartDeliveryTracking();
  const endMutation = useEndDeliveryTracking();
  const locationMutation = useUpdateDeliveryLocation();
  const statusMutation = useUpdateDeliveryAssignmentStatus();

  const [sharingAssignmentId, setSharingAssignmentId] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [lastSentMessage, setLastSentMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const stopLocalWatcher = useCallback(() => {
    watcherRef.current?.remove();
    watcherRef.current = null;
    socketRef.current?.disconnect();
    socketRef.current = null;
    setSharingAssignmentId(null);
  }, []);

  useEffect(() => {
    return () => {
      stopLocalWatcher();
    };
  }, [stopLocalWatcher]);

  const sendCoordinates = useCallback(
    async (
      assignmentId: string,
      coords: { latitude: number; longitude: number; accuracy: number | null },
      timestampMs: number,
    ) => {
      const payload = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        recordedAt: new Date(timestampMs).toISOString(),
      };
      const socket = socketRef.current;
      if (socket?.connected) {
        socket.emit(
          'delivery:location',
          { deliveryAssignmentId: assignmentId, ...payload },
          (ack?: { ok?: boolean; message?: string }) => {
            if (ack?.ok) {
              setLastSentMessage(
                isArabic
                  ? `آخر إرسال مباشر: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
                  : `Last live update: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
              );
              setErrorBanner(null);
            }
          },
        );
        return;
      }
      await locationMutation.mutateAsync({
        assignmentId,
        data: payload,
      });
      setLastSentMessage(
        isArabic
          ? `آخر إرسال (REST): ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
          : `Last update (REST): ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
      );
      setErrorBanner(null);
    },
    [isArabic, locationMutation],
  );

  const beginLocationSharing = useCallback(
    async (assignment: DeliveryAgentAssignmentItem) => {
      setErrorBanner(null);
      setPermissionDenied(false);

      const currentPermission = await Location.getForegroundPermissionsAsync();
      let granted = currentPermission.status === 'granted';

      if (!granted) {
        const proceed = await new Promise<boolean>((resolve) => {
          Alert.alert(
            isArabic ? 'إذن الموقع لمهمة التوصيل' : 'Location permission for delivery',
            isArabic
              ? 'يحتاج تطبيق عسل إسراء الملكي إلى موقع جهازك فقط أثناء تنفيذ هذا التوصيل النشط لعرض موقعك الحقيقي للعميل، ويتوقف التتبع تلقائيًا عند التسليم أو الإيقاف.'
              : 'Esraa Royal Honey uses your device location only while this delivery is active so the customer sees verified delivery progress. Sharing stops automatically when completed or stopped.',
            [
              { text: isArabic ? 'إلغاء' : 'Cancel', style: 'cancel', onPress: () => resolve(false) },
              { text: isArabic ? 'متابعة وطلب الإذن' : 'Continue', onPress: () => resolve(true) },
            ],
          );
        });
        if (!proceed) return;

        const requested = await Location.requestForegroundPermissionsAsync();
        granted = requested.status === 'granted';
      }

      if (!granted) {
        setPermissionDenied(true);
        setErrorBanner(
          isArabic
            ? 'تم رفض إذن الموقع. لا يمكن مشاركة الموقع دون موافقة الجهاز.'
            : 'Location permission was denied. Location cannot be shared without device permission.',
        );
        return;
      }

      try {
        await startMutation.mutateAsync({ assignmentId: assignment.id });
        stopLocalWatcher();
        if (accessToken) {
          socketRef.current = createTrackingSocket(accessToken);
        }
        setSharingAssignmentId(assignment.id);

        const initial = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await sendCoordinates(
          assignment.id,
          {
            latitude: initial.coords.latitude,
            longitude: initial.coords.longitude,
            accuracy: initial.coords.accuracy ?? null,
          },
          initial.timestamp || Date.now(),
        );

        watcherRef.current = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 10_000,
            distanceInterval: 25,
          },
          (position) => {
            void sendCoordinates(
              assignment.id,
              {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy ?? null,
              },
              position.timestamp || Date.now(),
            ).catch(() => {
              setErrorBanner(
                isArabic
                  ? 'تعذر إرسال تحديث الموقع؛ سيتم المحاولة مجددًا.'
                  : 'Could not send location update; will retry on next fix.',
              );
            });
          },
        );

        await queryClient.invalidateQueries({
          queryKey: getListDeliveryAssignmentsQueryKey(),
        });
      } catch {
        stopLocalWatcher();
        setErrorBanner(
          isArabic
            ? 'تعذر بدء جلسة مشاركة الموقع. تحقق من الصلاحيات والاتصال.'
            : 'Could not start location sharing. Check permissions and network.',
        );
      }
    },
    [accessToken, isArabic, queryClient, sendCoordinates, startMutation, stopLocalWatcher],
  );

  const stopLocationSharing = useCallback(
    async (assignmentId: string) => {
      stopLocalWatcher();
      try {
        await endMutation.mutateAsync({ assignmentId });
        await queryClient.invalidateQueries({
          queryKey: getListDeliveryAssignmentsQueryKey(),
        });
      } catch {
        setErrorBanner(
          isArabic
            ? 'أُوقف البث محليًا، لكن تعذر تحديث الخادم.'
            : 'Stopped local GPS, but server status update failed.',
        );
      }
    },
    [endMutation, isArabic, queryClient, stopLocalWatcher],
  );

  const advanceStage = useCallback(
    async (
      assignment: DeliveryAgentAssignmentItem,
      status: 'preparing' | 'out_for_delivery' | 'arrived' | 'delivered',
    ) => {
      try {
        await statusMutation.mutateAsync({
          assignmentId: assignment.id,
          data: { status },
        });
        if (status === 'delivered' && sharingAssignmentId === assignment.id) {
          stopLocalWatcher();
        }
        await queryClient.invalidateQueries({
          queryKey: getListDeliveryAssignmentsQueryKey(),
        });
      } catch {
        setErrorBanner(
          isArabic
            ? 'تعذر تحديث مرحلة التوصيل.'
            : 'Could not update the delivery stage.',
        );
      }
    },
    [isArabic, queryClient, sharingAssignmentId, statusMutation, stopLocalWatcher],
  );

  const direction = isArabic ? 'row-reverse' : 'row';
  const statusBarTop =
    Platform.OS === 'web'
      ? Math.max(insets.top, 67)
      : Math.max(insets.top, 8);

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
          onPress={() => router.back()}
          style={[
            styles.headerBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID="delivery-agent-back"
        >
          <MaterialCommunityIcons
            name={isArabic ? 'arrow-right' : 'arrow-left'}
            size={20}
            color={colors.foreground}
          />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          {isArabic ? 'مهام مندوب التوصيل' : 'Delivery agent tasks'}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.infoCard,
            { backgroundColor: colors.accent, borderColor: colors.border },
          ]}
        >
          <Text
            style={[
              styles.infoText,
              { color: colors.accentForeground, textAlign: isArabic ? 'right' : 'left' },
            ]}
          >
            {isArabic
              ? 'ملاحظة الخصوصية والتشغيل: لا يتم جمع موقعك إلا أثناء توصيل نشط بعد موافقتك. التتبع بالخلفية يتطلب بناء تطوير أصلي (Development Build) وليس متاحًا في Expo Go.'
              : 'Privacy & build note: Your location is only shared during an active assigned delivery after permission is granted. Background GPS requires a native development build, not Expo Go.'}
          </Text>
        </View>

        {lastSentMessage ? (
          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.success, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.infoText, { color: colors.successForeground }]}>
              {lastSentMessage}
            </Text>
          </View>
        ) : null}

        {errorBanner || permissionDenied ? (
          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.secondary, borderColor: colors.destructive },
            ]}
          >
            <Text style={[styles.infoText, { color: colors.destructive }]}>
              {errorBanner}
            </Text>
          </View>
        ) : null}

        {assignmentsQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} size="large" />
        ) : assignmentsQuery.isError ? (
          <Text style={[styles.emptyText, { color: colors.destructive }]}>
            {isArabic
              ? 'هذه الصفحة مخصصة لحسابات مندوبي التوصيل المفعّلين فقط.'
              : 'This screen is available only to active delivery agent accounts.'}
          </Text>
        ) : !(assignmentsQuery.data?.assignments?.length) ? (
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            {isArabic
              ? 'لا توجد طلبات مسندة إليك حاليًا.'
              : 'No delivery assignments are currently assigned to you.'}
          </Text>
        ) : (
          assignmentsQuery.data.assignments.map((item) => {
            const isSharing = sharingAssignmentId === item.id;
            const isActive =
              item.status !== 'delivered' &&
              item.status !== 'cancelled' &&
              item.orderStatus !== 'cancelled';
            const nextStage = NEXT_STAGE[item.status] ?? null;

            return (
              <View
                key={item.id}
                style={[
                  styles.card,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.ref, { color: colors.foreground }]}>
                  {item.orderReference}
                </Text>
                <Text
                  style={[
                    styles.meta,
                    { color: colors.mutedForeground, textAlign: isArabic ? 'right' : 'left' },
                  ]}
                >
                  {item.recipientName} • {isArabic ? item.cityAr : item.cityEn} — {item.area}
                </Text>
                <Text
                  style={[
                    styles.meta,
                    { color: colors.foreground, textAlign: isArabic ? 'right' : 'left' },
                  ]}
                >
                  {isArabic ? `حالة التوصيل: ${item.status}` : `Delivery stage: ${item.status}`}
                </Text>

                {isActive ? (
                  <View style={styles.actions}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        isSharing
                          ? void stopLocationSharing(item.id)
                          : void beginLocationSharing(item)
                      }
                      style={[
                        styles.btn,
                        {
                          backgroundColor: isSharing
                            ? colors.destructive
                            : colors.foreground,
                        },
                      ]}
                    >
                      <Text style={[styles.btnText, { color: '#FFFFFF' }]}>
                        {isSharing
                          ? isArabic
                            ? 'إيقاف مشاركة الموقع'
                            : 'Stop sharing location'
                          : isArabic
                            ? 'بدء مشاركة الموقع المباشر'
                            : 'Start live location sharing'}
                      </Text>
                    </Pressable>

                    {nextStage ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => void advanceStage(item, nextStage.value)}
                        style={[
                          styles.btnOutline,
                          { borderColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.btnOutlineText, { color: colors.foreground }]}>
                          {isArabic ? nextStage.ar : nextStage.en}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 38, height: 38 },
  headerTitle: { fontFamily: 'ElMessiri_700Bold', fontSize: 16 },
  content: {
    padding: 18,
    gap: 12,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  infoCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 12,
  },
  infoText: { fontFamily: 'Cairo_400Regular', fontSize: 11, lineHeight: 18 },
  emptyText: { fontFamily: 'Cairo_600SemiBold', fontSize: 13, textAlign: 'center', marginTop: 24 },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    padding: 15,
    gap: 6,
  },
  ref: { fontFamily: 'Cairo_700Bold', fontSize: 15, writingDirection: 'ltr' },
  meta: { fontFamily: 'Cairo_400Regular', fontSize: 12 },
  actions: { gap: 8, marginTop: 8 },
  btn: {
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnText: { fontFamily: 'Cairo_700Bold', fontSize: 12 },
  btnOutline: {
    minHeight: 42,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnOutlineText: { fontFamily: 'Cairo_600SemiBold', fontSize: 12 },
});

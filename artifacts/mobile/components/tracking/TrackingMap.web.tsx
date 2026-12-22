import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import type { TrackingMapProps } from './TrackingMap';

export function TrackingMap({
  locale,
  agentLocation,
  destination,
  statusBanner,
  isLiveConnected,
  trackingActive,
  isCancelled,
  isDelivered,
  hasAssignment,
}: TrackingMapProps) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';

  const openExternalMap = () => {
    const point = agentLocation ?? destination;
    if (!point) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${point.latitude},${point.longitude}`,
    )}`;
    void Linking.openURL(url);
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.secondary, borderColor: colors.border },
      ]}
      testID="order-tracking-map"
    >
      <View
        style={[
          styles.banner,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            flexDirection: isArabic ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View
          style={[
            styles.bannerDot,
            {
              backgroundColor: isCancelled
                ? colors.destructive
                : isLiveConnected && trackingActive
                  ? colors.successForeground
                  : colors.primary,
            },
          ]}
        />
        <Text numberOfLines={1} style={[styles.bannerText, { color: colors.foreground }]}>
          {statusBanner}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={[styles.iconCircle, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <MaterialCommunityIcons
            name={agentLocation ? 'map-marker-check-outline' : 'map-marker-radius-outline'}
            size={28}
            color={isCancelled ? colors.destructive : colors.primary}
          />
        </View>

        {agentLocation ? (
          <>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {isArabic ? 'إحداثيات المندوب المسجلة' : 'Verified agent coordinates'}
            </Text>
            <Text selectable style={[styles.coords, { color: colors.foreground }]}>
              {agentLocation.latitude.toFixed(5)}, {agentLocation.longitude.toFixed(5)}
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {isArabic
                ? 'الخريطة التفاعلية الأصلية متوفرة في تطبيق الهاتف (Android / iOS).'
                : 'The native interactive map runs on Android and iOS builds.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={openExternalMap}
              style={[styles.mapLinkButton, { backgroundColor: colors.foreground }]}
              testID="order-tracking-open-maps"
            >
              <MaterialCommunityIcons name="open-in-new" size={14} color={colors.card} />
              <Text style={[styles.mapLinkText, { color: colors.card }]}>
                {isArabic ? 'فتح الموقع في خرائط Google' : 'Open coordinates in Google Maps'}
              </Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {isCancelled
                ? isArabic
                  ? 'التتبع المباشر غير متاح للطلب الملغى'
                  : 'Live tracking is unavailable for cancelled orders'
                : isDelivered
                  ? isArabic
                    ? 'تم تسليم الطلب وإيقاف مشاركة الموقع'
                    : 'Order delivered and location sharing ended'
                  : !hasAssignment
                    ? isArabic
                      ? 'لم يُعيّن مندوب توصيل بعد'
                      : 'No delivery agent assigned yet'
                    : !trackingActive
                      ? isArabic
                        ? 'لم يبدأ المندوب مشاركة موقعه بعد'
                        : 'The delivery agent has not started sharing location yet'
                      : isArabic
                        ? 'بانتظار أول موقع حقيقي من المندوب'
                        : 'Waiting for the first verified location from the agent'}
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {isArabic
                ? 'لا نعرض أي موقع افتراضي؛ ستظهر الإحداثيات والخريطة فور إرسال موقع فعلي.'
                : 'No simulated location is shown; coordinates appear only when a verified GPS update arrives.'}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 224,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    justifyContent: 'space-between',
    gap: 12,
  },
  banner: {
    alignSelf: 'flex-end',
    maxWidth: '94%',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 7,
  },
  bannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bannerText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 11,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingBottom: 6,
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'ElMessiri_700Bold',
    fontSize: 13,
    textAlign: 'center',
  },
  coords: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 12,
    writingDirection: 'ltr',
  },
  subtitle: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
  },
  mapLinkButton: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  mapLinkText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 11,
  },
});

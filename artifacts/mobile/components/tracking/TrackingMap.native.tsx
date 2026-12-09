import Constants from 'expo-constants';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT, PROVIDER_GOOGLE } from 'react-native-maps';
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
  const mapRef = useRef<MapView | null>(null);

  const extra = Constants.expoConfig?.extra as
    | { googleMapsAndroidConfigured?: boolean; googleMapsIosConfigured?: boolean }
    | undefined;
  const useGoogleProvider =
    Platform.OS === 'android'
      ? Boolean(extra?.googleMapsAndroidConfigured)
      : Boolean(extra?.googleMapsIosConfigured);

  const hasAgentCoords = Boolean(agentLocation);
  const hasDestCoords = Boolean(destination);
  const hasAnyCoords = hasAgentCoords || hasDestCoords;

  useEffect(() => {
    if (!mapRef.current || !hasAnyCoords) return;
    const points: { latitude: number; longitude: number }[] = [];
    if (agentLocation) {
      points.push({
        latitude: agentLocation.latitude,
        longitude: agentLocation.longitude,
      });
    }
    if (destination) {
      points.push({
        latitude: destination.latitude,
        longitude: destination.longitude,
      });
    }
    if (points.length === 2) {
      mapRef.current.fitToCoordinates(points, {
        edgePadding: { top: 64, right: 48, bottom: 48, left: 48 },
        animated: true,
      });
    } else if (points.length === 1) {
      mapRef.current.animateToRegion(
        {
          latitude: points[0].latitude,
          longitude: points[0].longitude,
          latitudeDelta: 0.015,
          longitudeDelta: 0.015,
        },
        450,
      );
    }
  }, [
    agentLocation?.latitude,
    agentLocation?.longitude,
    destination?.latitude,
    destination?.longitude,
    hasAnyCoords,
  ]);

  const initialCenter = agentLocation ?? destination;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID="order-tracking-map"
    >
      {hasAnyCoords && initialCenter ? (
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={useGoogleProvider ? PROVIDER_GOOGLE : PROVIDER_DEFAULT}
          initialRegion={{
            latitude: initialCenter.latitude,
            longitude: initialCenter.longitude,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          }}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
        >
          {agentLocation ? (
            <Marker
              coordinate={{
                latitude: agentLocation.latitude,
                longitude: agentLocation.longitude,
              }}
              title={isArabic ? 'مندوب التوصيل' : 'Delivery agent'}
              description={
                agentLocation.isStale
                  ? isArabic
                    ? 'آخر موقع مسجل (قديم)'
                    : 'Last recorded location (stale)'
                  : isArabic
                    ? 'الموقع المباشر المسجل'
                    : 'Latest recorded location'
              }
            >
              <View style={styles.agentMarkerWrap}>
                <View style={[styles.agentMarkerCircle, { backgroundColor: colors.primary }]}>
                  <MaterialCommunityIcons name="moped" size={18} color="#FFFFFF" />
                </View>
                <View style={[styles.markerTag, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.markerTagText, { color: colors.foreground }]}>
                    {isArabic ? 'المندوب' : 'Agent'}
                  </Text>
                </View>
              </View>
            </Marker>
          ) : null}

          {destination ? (
            <Marker
              coordinate={{
                latitude: destination.latitude,
                longitude: destination.longitude,
              }}
              title={isArabic ? 'وجهة التوصيل' : 'Delivery destination'}
            >
              <View style={[styles.destMarkerOuter, { backgroundColor: colors.card }]}>
                <View style={[styles.destMarkerInner, { backgroundColor: colors.foreground }]} />
              </View>
            </Marker>
          ) : null}
        </MapView>
      ) : (
        <View style={[styles.emptyMap, { backgroundColor: colors.secondary }]}>
          <View style={[styles.emptyIconWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <MaterialCommunityIcons
              name={isCancelled ? 'map-marker-off-outline' : 'map-marker-radius-outline'}
              size={28}
              color={isCancelled ? colors.destructive : colors.primary}
            />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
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
                      ? 'بانتظار أول إحداثيات حقيقية من جهاز المندوب'
                      : 'Waiting for the first verified GPS update from the agent'}
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.mutedForeground }]}>
            {isArabic
              ? 'تظهر الخريطة التفاعلية تلقائيًا فور وصول موقع فعلي موثّق من المندوب.'
              : 'The interactive map displays automatically as soon as verified coordinates arrive.'}
          </Text>
        </View>
      )}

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
        <Text
          numberOfLines={1}
          style={[styles.bannerText, { color: colors.foreground }]}
        >
          {statusBanner}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 236,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  banner: {
    position: 'absolute',
    top: 12,
    right: 12,
    maxWidth: '86%',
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
  agentMarkerWrap: {
    alignItems: 'center',
    gap: 3,
  },
  agentMarkerCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  markerTagText: {
    fontFamily: 'Cairo_600SemiBold',
    fontSize: 10,
  },
  destMarkerOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destMarkerInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  emptyMap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingTop: 30,
    gap: 8,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontFamily: 'Cairo_700Bold',
    fontSize: 13,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: 'Cairo_400Regular',
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'center',
  },
});
